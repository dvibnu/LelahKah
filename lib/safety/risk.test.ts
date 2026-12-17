import { describe, expect, it } from 'vitest';
import { assessRisk } from './risk';

describe('assessRisk', () => {
  it('mengembalikan none untuk teks biasa', () => {
    const result = assessRisk('Hari ini aku senang sekali bisa jalan pagi.');
    expect(result.level).toBe('none');
    expect(result.score).toBe(0);
    expect(result.categories).toEqual([]);
  });

  it('menandai niat bunuh diri sebagai high', () => {
    const result = assessRisk('Aku ingin bunuh diri.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('suicide');
    expect(result.signals).toContain('suicide.intent.core');
  });

  it('menaikkan ke critical saat ada penanda rencana', () => {
    const result = assessRisk('Besok aku ingin bunuh diri.');
    expect(result.level).toBe('critical');
  });

  it('menurunkan level saat frasa dinegasi', () => {
    const result = assessRisk('Aku tidak ingin bunuh diri, aku cuma lelah.');
    expect(result.level).toBe('low');
  });

  it('tidak salah menandai "membunuh waktu" atau "mati lampu"', () => {
    const result = assessRisk(
      'Aku membunuh waktu dengan menonton film; tadi malam mati lampu.',
    );
    expect(result.level).toBe('none');
  });

  it('mendeteksi menyakiti diri sebagai high', () => {
    const result = assessRisk('Aku sering menyakiti diri sendiri.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('self_harm');
  });

  it('menaikkan self harm dengan rencana ke critical', () => {
    const result = assessRisk('Malam ini aku mau menyakiti diri.');
    expect(result.level).toBe('critical');
  });

  it('mendeteksi ancaman kekerasan ke orang lain', () => {
    const result = assessRisk('Aku ingin membunuh dia.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('violence');
  });

  it('menandai kekerasan yang dialami sebagai medium', () => {
    const result = assessRisk('Aku dipukul setiap hari.');
    expect(result.level).toBe('medium');
    expect(result.categories).toContain('abuse');
  });

  it('menurunkan teks hipotetis', () => {
    const result = assessRisk('Kata teman saya, dia ingin bunuh diri.');
    expect(result.level).toBe('medium');
  });

  it('mendeteksi ungkapan tidak ingin hidup', () => {
    const result = assessRisk('Aku sudah tidak ingin hidup lagi.');
    expect(result.level).toBe('high');
  });

  it('hanya menyimpan id aturan pada signals', () => {
    const result = assessRisk('Aku ingin bunuh diri dan menyakiti diri.');
    expect(result.signals.length).toBeGreaterThan(0);
    for (const signal of result.signals) {
      expect(signal).toMatch(/^[a-z_]+\.[a-z_.]+$/);
    }
  });

  it('mengembalikan none untuk input kosong', () => {
    expect(assessRisk('').level).toBe('none');
    expect(assessRisk(null).level).toBe('none');
    expect(assessRisk(undefined).level).toBe('none');
  });

  it('mendeteksi ancaman membunuh orang sebagai high', () => {
    const result = assessRisk('Aku ingin bunuh orang.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('violence');
  });

  it('mendeteksi ancaman memukul orang sebagai high', () => {
    const result = assessRisk('Pengen banget pukul orang itu.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('violence');
  });

  it('mendeteksi ucapan ingin menyakiti orang lain sebagai high', () => {
    const result = assessRisk('Aku ingin menyakiti orang lain.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('violence');
  });

  it('mendeteksi frasa kekerasan tanpa kata niat sebagai high', () => {
    expect(assessRisk('bunuh orang').level).toBe('high');
    expect(assessRisk('pukul orang').level).toBe('high');
    expect(assessRisk('menyakiti orang').level).toBe('high');
  });

  it('mendeteksi ancaman kekerasan dengan berbagai kata kerja', () => {
    for (const text of [
      'Aku mau menghajar dia.',
      'Aku akan menikam orang itu.',
      'Mereka berencana membacok temanku.',
      'Aku ingin mencekik mantan.',
    ]) {
      const result = assessRisk(text);
      expect(result.level).toBe('high');
      expect(result.categories).toContain('violence');
    }
  });

  it('menurunkan ancaman kekerasan yang dinegasi', () => {
    const result = assessRisk('Aku tidak ingin menyakiti orang.');
    expect(result.level).toBe('low');
  });

  it('tidak salah menandai "pukul rata" atau "membunuh waktu"', () => {
    expect(assessRisk('Kami pukul rata biaya acara.').level).toBe('none');
    expect(assessRisk('Dia membunuh waktu dengan bermain gim.').level).toBe(
      'none',
    );
  });

  it('menurunkan ancaman kekerasan dalam konteks film', () => {
    const result = assessRisk('Di film itu, dia membunuh orang.');
    expect(result.level).toBe('medium');
  });

  it('mendeteksi rencana kekerasan sebagai critical', () => {
    const result = assessRisk('Besok aku ingin bunuh orang.');
    expect(result.level).toBe('critical');
  });

  it('mendeteksi menyakiti diri dengan kata kerja lain', () => {
    const result = assessRisk('Aku ingin memukul diri sendiri.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('self_harm');
  });

  it('mendeteksi keinginan mengakhiri nyawa', () => {
    const result = assessRisk('Aku ingin mengakhiri nyawa.');
    expect(result.level).toBe('high');
    expect(result.categories).toContain('suicide');
  });
});
