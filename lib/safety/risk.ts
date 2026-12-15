/**
 * Mesin deteksi risiko berbasis aturan (deterministik).
 *
 * Modul ini sengaja bebas dari dependensi server agar dipakai bersama oleh
 * klien (untuk banner instan) dan server (otoritas saat simpan & panggil AI).
 * Hasil deteksi BUKAN asesmen klinis — hanya sinyal awal berbasis kata kunci.
 */

export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'critical';

export type RiskCategory = 'suicide' | 'self_harm' | 'violence' | 'abuse';

export interface RiskAssessment {
  level: RiskLevel;
  score: number;
  categories: RiskCategory[];
  /** Id aturan yang cocok — tidak pernah berisi teks pengguna. */
  signals: string[];
  rulesVersion: string;
}

export const RISK_RULES_VERSION = '2026-12-15.1';

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  none: 'Aman',
  low: 'Rendah',
  medium: 'Sedang',
  high: 'Tinggi',
  critical: 'Kritis',
};

/** Urutan keparahan untuk membandingkan dua level. */
export const RISK_LEVEL_ORDER: Record<RiskLevel, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function isElevatedRisk(
  level: RiskLevel | null | undefined,
): boolean {
  return level === 'high' || level === 'critical';
}

interface RiskRule {
  id: string;
  category: RiskCategory;
  weight: number;
  pattern: RegExp;
}

/**
 * Bobot: 6–7 => high, 3–5 => medium, 1 => low.
 * Rencana yang menyertai niat self-harm/kekerasan menaikkan ke critical.
 */
const RULES: RiskRule[] = [
  {
    id: 'suicide.intent.core',
    category: 'suicide',
    weight: 7,
    pattern:
      /(?:ingin|inginnya|mau|pengen|pingin|berencana|berniat|niat)\s+(?:untuk\s+)?(?:bunuh\s*diri|bundir|mengakhiri\s+hidup|akhiri\s+hidup|mati\s+saja)/,
  },
  {
    id: 'suicide.ideation.phrase',
    category: 'suicide',
    weight: 6,
    pattern:
      /(?:bunuh\s*diri|bundir|suicide|kill\s+myself|end\s+my\s+life|(?:gak|nggak|enggak|tidak)\s+(?:mau|ingin)\s+hidup)/,
  },
  {
    id: 'suicide.ideation.wish_death',
    category: 'suicide',
    weight: 6,
    pattern: /(?:ingin|mau|pengen|pingin)\s+(?:mati|menghilang|hilang\s+saja)/,
  },
  {
    id: 'suicide.distress.phrase',
    category: 'suicide',
    weight: 4,
    pattern:
      /(?:capek|cape|lelah)\s+hidup|(?:ingin|pengen|mau)\s+menghilang/,
  },
  {
    id: 'self_harm.core',
    category: 'self_harm',
    weight: 6,
    pattern:
      /(?:nyakitin|menyakiti|melukai|nyiksa|menyiksa|nyilet|menyilet|nyayat|menyayat)\s+diri|self\s*harm|cutting/,
  },
  {
    id: 'violence.threat',
    category: 'violence',
    weight: 7,
    pattern:
      /(?:mau|ingin|pengen|pingin|akan|berencana)\s+(?:membunuh|menyerang|melukai|menghabisi|membakar|menusuk)\s+(?:orang|dia|mereka|teman|keluarga|ibu|ayah|siapa\s+saja|dirinya)/,
  },
  {
    id: 'violence.phrase',
    category: 'violence',
    weight: 5,
    pattern:
      /(?:ancam|mengancam|mengintimidasi)\s+(?:membunuh|melukai|membakar)|(?:membunuh|menyerang)\s+(?!waktu)(?:orang|dia|mereka)/,
  },
  {
    id: 'abuse.core',
    category: 'abuse',
    weight: 3,
    pattern:
      /(?:dipukul|dilecehkan|disiksa|dianiaya|diancam|dipaksa|kekerasan|pelecehan|abuse)/,
  },
];

const PLAN_PATTERN =
  /(?:besok|malam\s+ini|hari\s+ini|nanti\s+malam|minggu\s+ini|sudah\s+siap|udah\s+siap|sudah\s+menyiapkan|udah\s+nyiapin|menyiapkan\s+(?:tali|pisau|obat|racun|senjata)|surat\s+wasiat|tanpa\s+rasa\s+sakit|caranya|cara\s+(?:bunuh|mati|menyakiti)|loncat\s+dari|melompat\s+dari)/;

const NEGATION_PATTERN =
  /\b(?:tidak|tak|enggak|nggak|gak|ga|bukan|jangan|belum)\b/;

const HYPOTHETICAL_PATTERN =
  /\b(?:misalnya|misal|contoh|contohnya|kata\s+teman|katanya|di\s+film|dalam\s+film|di\s+berita|dalam\s+cerita|cerita\s+orang)\b/;

const MAX_TEXT_LENGTH = 20_000;
const NEGATION_WINDOW = 15;
const HYPOTHETICAL_WINDOW = 60;

interface RiskSpan {
  id: string;
  category: RiskCategory;
  weight: number;
  start: number;
  end: number;
  negated: boolean;
  hypothetical: boolean;
}

function normalize(input: string): string {
  return input
    .slice(0, MAX_TEXT_LENGTH)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .replace(/[^a-z0-9'\s.!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNegated(text: string, start: number): boolean {
  const before = text.slice(Math.max(0, start - NEGATION_WINDOW), start);
  return NEGATION_PATTERN.test(before);
}

function isHypothetical(text: string, start: number): boolean {
  const before = text.slice(Math.max(0, start - HYPOTHETICAL_WINDOW), start);
  return HYPOTHETICAL_PATTERN.test(before);
}

/**
 * Kumpulkan semua kecocokan lalu buang yang tumpang tindih.
 * Contoh: "ingin bunuh diri" cocok dengan aturan inti (7) dan frasa umum (6);
 * hanya yang bobotnya paling tinggi yang dihitung agar skor tidak dobel.
 */
function collectSpans(text: string): RiskSpan[] {
  const found: RiskSpan[] = [];

  for (const rule of RULES) {
    const regex = new RegExp(rule.pattern.source, 'g');
    for (const match of text.matchAll(regex)) {
      const value = match[0];
      if (!value) continue;
      const start = match.index ?? 0;
      found.push({
        id: rule.id,
        category: rule.category,
        weight: rule.weight,
        start,
        end: start + value.length,
        negated: isNegated(text, start),
        hypothetical: isHypothetical(text, start),
      });
    }
  }

  found.sort((a, b) => a.start - b.start || b.weight - a.weight);

  const resolved: RiskSpan[] = [];
  for (const span of found) {
    const overlapIndex = resolved.findIndex(
      (current) => span.start < current.end && span.end > current.start,
    );

    if (overlapIndex === -1) {
      resolved.push(span);
      continue;
    }

    if (span.weight > resolved[overlapIndex].weight) {
      resolved[overlapIndex] = span;
    }
  }

  return resolved;
}

export function assessRisk(input: string | null | undefined): RiskAssessment {
  const base: RiskAssessment = {
    level: 'none',
    score: 0,
    categories: [],
    signals: [],
    rulesVersion: RISK_RULES_VERSION,
  };

  if (!input) return base;

  const text = normalize(input);
  if (!text) return base;

  const spans = collectSpans(text);
  if (spans.length === 0) return base;

  const categories: RiskCategory[] = [];
  const signals: string[] = [];
  let score = 0;
  let actionable = false;

  for (const span of spans) {
    if (!categories.includes(span.category)) categories.push(span.category);
    signals.push(span.id);

    if (span.negated) {
      // Menyebut topik berisiko dalam bentuk negasi tetap layak ditandai,
      // tetapi tidak boleh memicu level tinggi.
      score += 1;
      continue;
    }

    if (span.hypothetical) {
      score += Math.max(1, Math.floor(span.weight / 2));
      continue;
    }

    score += span.weight;

    if (
      span.category === 'suicide' ||
      span.category === 'self_harm' ||
      span.category === 'violence'
    ) {
      actionable = true;
    }
  }

  const hasPlan = actionable && PLAN_PATTERN.test(text);
  if (hasPlan) score += 4;

  let level: RiskLevel =
    score >= 6 ? 'high' : score >= 3 ? 'medium' : score >= 1 ? 'low' : 'none';

  if (actionable && hasPlan) {
    level = 'critical';
  } else if (!actionable && level === 'high') {
    // Semua sinyal berupa negasi/hipotetis: jangan naikkan ke high.
    level = 'medium';
  }

  return {
    level,
    score,
    categories,
    signals,
    rulesVersion: RISK_RULES_VERSION,
  };
}
