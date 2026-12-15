interface SupabaseErrorLike {
  code?: string;
  message?: string;
}

/**
 * Pesan error simpan catatan yang bisa ditampilkan ke pengguna.
 * Detail teknis tetap dicetak ke console oleh pemanggil.
 */
export function getNoteSaveErrorMessage(
  error: SupabaseErrorLike | null | undefined,
): string {
  if (!error) {
    return 'Catatan gagal disimpan. Silakan coba lagi.';
  }

  // Tabel belum ada / belum masuk schema cache PostgREST.
  if (error.code === 'PGRST205') {
    return 'Tabel "private_notes" belum tersedia di database';
  }

  // Kolom baru belum ada (migrasi risiko belum dijalankan).
  if (error.code === 'PGRST204') {
    return 'Kolom risiko pada tabel "private_notes" belum tersedia. Jalankan migrasi database terlebih dahulu.';
  }

  // RLS / hak akses.
  if (error.code === '42501') {
    return 'Akses ditolak. Pastikan kamu sudah login dan policy RLS tabel "notes" sudah benar.';
  }

  // Foreign key user_id tidak cocok dengan auth.users.
  if (error.code === '23503') {
    return 'Akunmu belum terhubung dengan benar ke database. Coba logout lalu login kembali.';
  }

  return error.message || 'Catatan gagal disimpan. Silakan coba lagi.';
}
