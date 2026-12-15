import { describe, expect, it } from 'vitest';
import {
  INSIGHT_BREVITY_GUIDE,
  MAX_INSIGHT_TOKENS,
  trimToCompleteSentence,
} from './insight';

describe('trimToCompleteSentence', () => {
  it('mengembalikan teks utuh apa adanya', () => {
    const text = 'Terima kasih sudah bercerita. Kamu tidak sendirian.';
    expect(trimToCompleteSentence(text)).toBe(text);
  });

  it('membuang kalimat terakhir yang terpotong', () => {
    const text =
      'Terima kasih sudah bercerita. Coba tarik napas perlahan dulu. Kamu tidak';
    expect(trimToCompleteSentence(text)).toBe(
      'Terima kasih sudah bercerita. Coba tarik napas perlahan dulu.',
    );
  });

  it('mempertahankan emoji setelah kalimat terakhir', () => {
    const text = 'Kamu berharga. 🤍';
    expect(trimToCompleteSentence(text)).toBe(text);
  });

  it('memotong di batas kata bila tidak ada tanda akhir kalimat', () => {
    expect(trimToCompleteSentence('Kamu tidak sendirian dan aku di sini untuk')).toBe(
      'Kamu tidak sendirian dan aku di sini…',
    );
  });

  it('menangani tanda kutip dan kurung setelah titik', () => {
    const text = 'Ia bilang "aku baik-baik saja." Lalu ia diam. Aku menunggu';
    expect(trimToCompleteSentence(text)).toBe(
      'Ia bilang "aku baik-baik saja." Lalu ia diam.',
    );
  });

  it('mengembalikan string kosong untuk input kosong', () => {
    expect(trimToCompleteSentence('')).toBe('');
    expect(trimToCompleteSentence('   ')).toBe('');
  });
});

describe('pengaturan insight', () => {
  it('menetapkan batas token 300', () => {
    expect(MAX_INSIGHT_TOKENS).toBe(300);
  });

  it('memuat arahan panjang jawaban', () => {
    expect(INSIGHT_BREVITY_GUIDE).toContain('4-5 kalimat');
    expect(INSIGHT_BREVITY_GUIDE).toContain('selesai dan utuh');
  });
});
