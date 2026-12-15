-- Menambahkan metadata deteksi risiko pada catatan pribadi.
-- Jalankan di Supabase SQL Editor (repo ini belum memakai Supabase CLI).
-- Setelah DDL, PostgREST biasanya memuat ulang skema otomatis.
-- Jika muncul error PGRST204/PGRST205, jalankan: notify pgrst, 'reload schema';

alter table private_notes
  add column if not exists risk_level text not null default 'none'
    check (risk_level in ('none', 'low', 'medium', 'high', 'critical')),
  add column if not exists risk_score smallint not null default 0,
  add column if not exists risk_categories text[] not null default '{}',
  add column if not exists risk_signals text[] not null default '{}',
  add column if not exists risk_rules_version text,
  add column if not exists risk_checked_at timestamptz,
  add column if not exists risk_acknowledged_at timestamptz;

create index if not exists private_notes_risk_idx
  on private_notes (user_id, risk_level);
