/**
 * Pengaturan keluaran insight AI.
 *
 * Model yang dipakai (gpt-oss) memakai sebagian jatah token untuk reasoning,
 * sehingga jawaban bisa terpotong di tengah kalimat bila hanya dibatasi
 * lewat `max_completion_tokens`. Karena itu batas token dipasangkan dengan
 * arahan singkat + perapian kalimat terakhir.
 */

/** Batas token keluaran (termasuk token reasoning model). */
export const MAX_INSIGHT_TOKENS = 300;

/**
 * Arahan agar model menutup jawaban sebelum kehabisan token,
 * bukan dipotong di tengah kalimat.
 */
export const INSIGHT_BREVITY_GUIDE = [
  'Batas panjang jawaban (WAJIB):',
  '- Jawab 4-5 kalimat pendek, sekitar 80-100 kata.',
  '- Tanpa daftar berbutir, tanpa judul, dan tanpa basa-basi pembuka.',
  '- Setiap kalimat harus selesai dan utuh; jangan menggantung.',
  '- Jika ruang jawaban hampir habis, tutup dengan satu kalimat utuh',
  '  yang menenangkan, bukan kalimat yang terpotong.',
].join('\n');

/** Akhir kalimat: tanda baca inti, opsional diikuti tanda kutip/kurung. */
const SENTENCE_END = /[.!?…]["'”’)\]]*(?=\s|$)/g;

/**
 * Memastikan teks berakhir pada kalimat yang utuh.
 *
 * Dipakai saat model berhenti karena batas token (`finish_reason: 'length'`).
 * Bila teks sudah utuh, teks dikembalikan apa adanya.
 */
export function trimToCompleteSentence(input: string): string {
  const text = input.trim();
  if (!text) return '';

  let lastEnd = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    lastEnd = (match.index ?? 0) + match[0].length;
  }

  if (lastEnd > 0) {
    const tail = text.slice(lastEnd).trim();

    // Sisa hanya emoji/tanda baca: teks sudah utuh, jangan dipotong.
    if (!/[a-z0-9]/i.test(tail)) return text;

    return text.slice(0, lastEnd).trim();
  }

  // Tidak ada akhir kalimat yang bisa dipakai: potong di batas kata agar
  // tidak ada kata yang terbelah, lalu tandai bahwa kalimat belum selesai.
  const lastSpace = text.lastIndexOf(' ');
  const head = lastSpace > 0 ? text.slice(0, lastSpace).trim() : text;
  return `${head}…`;
}
