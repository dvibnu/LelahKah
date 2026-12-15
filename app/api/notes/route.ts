import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { assessRisk } from '@/lib/safety/risk';
import { checkRateLimit } from '@/lib/rate-limit';
import { getNoteSaveErrorMessage } from '@/lib/supabase/errors';

const cardColorSchema = z.enum(['orange', 'sage', 'wine']);

const createBodySchema = z.object({
  title: z.string().max(200).optional().default(''),
  plain_text: z.string().trim().min(1).max(20_000),
  content_json: z.unknown(),
  card_color: cardColorSchema.optional().default('orange'),
});

const updateBodySchema = createBodySchema.extend({
  id: z.string().uuid(),
});

const acknowledgeBodySchema = z.object({
  id: z.string().uuid(),
  acknowledgeRisk: z.literal(true),
});

// Batas kasar untuk mencegah payload JSON yang tidak wajar.
const MAX_CONTENT_JSON_LENGTH = 200_000;

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return { supabase, user };
}

function isValidContentSize(contentJson: unknown): boolean {
  try {
    return JSON.stringify(contentJson ?? null).length <= MAX_CONTENT_JSON_LENGTH;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu.' },
        { status: 401 },
      );
    }

    const { supabase, user } = auth;

    if (!checkRateLimit(`notes:${user.id}`, 60)) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
        { status: 429 },
      );
    }

    const json = await request.json().catch(() => null);
    const parsed = createBodySchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data catatan tidak valid.' },
        { status: 400 },
      );
    }

    if (!isValidContentSize(parsed.data.content_json)) {
      return NextResponse.json(
        { error: 'Isi catatan terlalu besar untuk disimpan.' },
        { status: 413 },
      );
    }

    const now = new Date().toISOString();
    const finalTitle = parsed.data.title.trim() || 'Catatan Tanpa Judul';
    const assessment = assessRisk(`${finalTitle}\n${parsed.data.plain_text}`);

    const riskFields = {
      risk_level: assessment.level,
      risk_score: assessment.score,
      risk_categories: assessment.categories,
      risk_signals: assessment.signals,
      risk_rules_version: assessment.rulesVersion,
      risk_checked_at: now,
      risk_acknowledged_at: null,
    };

    const baseNote = {
      id: crypto.randomUUID(),
      user_id: user.id,
      title: finalTitle,
      content_json: parsed.data.content_json,
      plain_text: parsed.data.plain_text,
      card_color: parsed.data.card_color,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from('private_notes')
      .insert([{ ...baseNote, ...riskFields }])
      .select()
      .single();

    // Migrasi kolom risiko belum dijalankan: catatan tetap disimpan agar
    // pengguna tidak kehilangan tulisannya, metadata risiko dilengkapi di
    // respons sehingga UI langsung bisa menampilkan peringatan.
    if (error?.code === 'PGRST204') {
      const fallback = await supabase
        .from('private_notes')
        .insert([baseNote])
        .select()
        .single();

      if (fallback.error) {
        console.error('Gagal menyimpan catatan:', fallback.error.code);
        return NextResponse.json(
          { error: getNoteSaveErrorMessage(fallback.error) },
          { status: 500 },
        );
      }

      return NextResponse.json(
        { note: { ...fallback.data, ...riskFields } },
        { status: 201 },
      );
    }

    if (error) {
      console.error('Gagal menyimpan catatan:', error.code);
      return NextResponse.json(
        { error: getNoteSaveErrorMessage(error) },
        { status: 500 },
      );
    }

    return NextResponse.json({ note: data }, { status: 201 });
  } catch (error) {
    console.error(
      'Notes API error:',
      error instanceof Error ? error.message : 'unknown',
    );
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat menyimpan catatan.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await getAuthenticatedUser();
    if (!auth) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu.' },
        { status: 401 },
      );
    }

    const { supabase, user } = auth;

    if (!checkRateLimit(`notes:${user.id}`, 60)) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan. Coba lagi sebentar.' },
        { status: 429 },
      );
    }

    const json = await request.json().catch(() => null);
    if (!json || typeof json !== 'object') {
      return NextResponse.json(
        { error: 'Data catatan tidak valid.' },
        { status: 400 },
      );
    }

    // Hanya menandai bahwa pengguna sudah melihat peringatan risiko.
    if ('acknowledgeRisk' in json) {
      const parsed = acknowledgeBodySchema.safeParse(json);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Data catatan tidak valid.' },
          { status: 400 },
        );
      }

      const { data, error } = await supabase
        .from('private_notes')
        .update({ risk_acknowledged_at: new Date().toISOString() })
        .eq('id', parsed.data.id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error?.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Catatan tidak ditemukan.' },
          { status: 404 },
        );
      }

      if (error) {
        console.error('Gagal menandai catatan:', error.code);
        return NextResponse.json(
          { error: 'Gagal menyimpan status catatan.' },
          { status: 500 },
        );
      }

      return NextResponse.json({ note: data });
    }

    const parsed = updateBodySchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Data catatan tidak valid.' },
        { status: 400 },
      );
    }

    if (!isValidContentSize(parsed.data.content_json)) {
      return NextResponse.json(
        { error: 'Isi catatan terlalu besar untuk disimpan.' },
        { status: 413 },
      );
    }

    const now = new Date().toISOString();
    const finalTitle = parsed.data.title.trim() || 'Catatan Tanpa Judul';
    const assessment = assessRisk(`${finalTitle}\n${parsed.data.plain_text}`);

    const riskFields = {
      risk_level: assessment.level,
      risk_score: assessment.score,
      risk_categories: assessment.categories,
      risk_signals: assessment.signals,
      risk_rules_version: assessment.rulesVersion,
      risk_checked_at: now,
      // Isi berubah: minta pengguna melihat peringatan lagi bila perlu.
      risk_acknowledged_at: null,
    };

    const contentFields = {
      title: finalTitle,
      content_json: parsed.data.content_json,
      plain_text: parsed.data.plain_text,
      card_color: parsed.data.card_color,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from('private_notes')
      .update({ ...contentFields, ...riskFields })
      .eq('id', parsed.data.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error?.code === 'PGRST204') {
      const fallback = await supabase
        .from('private_notes')
        .update(contentFields)
        .eq('id', parsed.data.id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (fallback.error?.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Catatan tidak ditemukan.' },
          { status: 404 },
        );
      }

      if (fallback.error) {
        console.error('Gagal memperbarui catatan:', fallback.error.code);
        return NextResponse.json(
          { error: getNoteSaveErrorMessage(fallback.error) },
          { status: 500 },
        );
      }

      return NextResponse.json({
        note: { ...fallback.data, ...riskFields },
      });
    }

    if (error?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Catatan tidak ditemukan.' },
        { status: 404 },
      );
    }

    if (error) {
      console.error('Gagal memperbarui catatan:', error.code);
      return NextResponse.json(
        { error: getNoteSaveErrorMessage(error) },
        { status: 500 },
      );
    }

    return NextResponse.json({ note: data });
  } catch (error) {
    console.error(
      'Notes API error:',
      error instanceof Error ? error.message : 'unknown',
    );
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat menyimpan catatan.' },
      { status: 500 },
    );
  }
}
