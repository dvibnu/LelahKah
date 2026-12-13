'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Ambil callbackUrl & validasi agar hanya menerima path internal (diawali '/')
  const rawCallbackUrl = searchParams.get('callbackUrl');
  const hasCustomCallback = Boolean(
    rawCallbackUrl && rawCallbackUrl.startsWith('/') && rawCallbackUrl !== '/',
  );
  const callbackUrl =
    rawCallbackUrl && rawCallbackUrl.startsWith('/') ? rawCallbackUrl : '/';

  const reason = searchParams.get('reason');
  const isFromCerita = callbackUrl.startsWith('/cerita');

  const loginNotice =
    reason === 'sesi-berakhir'
      ? 'Sesi kamu sudah berakhir. Masuk kembali untuk melanjutkan dan menyimpan catatanmu.'
      : reason === 'catatan'
        ? 'Masuk dulu untuk menyimpan catatanmu. Draf catatanmu sudah kami simpan sementara.'
        : isFromCerita
          ? 'Masuk dulu untuk menulis catatan. Setelah masuk, kamu akan diarahkan kembali ke halaman catatan.'
          : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        if (error.message.toLowerCase().includes('invalid login credentials')) {
          setErrorMessage('Email atau kata sandi yang kamu masukkan salah.');
        } else if (error.message.toLowerCase().includes('email not confirmed')) {
          setErrorMessage(
            'Email kamu belum diverifikasi. Silakan cek kotak masuk email terlebih dahulu.',
          );
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      // Cek role di public.profiles: jika admin dan tidak ada callback khusus, arahkan ke /admin
      let targetUrl = callbackUrl;
      if (data.user && !hasCustomCallback) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single();

        if (profile?.role === 'admin') {
          targetUrl = '/admin';
        }
      }

      router.push(targetUrl);
      router.refresh();
    } catch {
      setErrorMessage('Terjadi kesalahan saat masuk. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  // Teruskan callbackUrl ke halaman register jika user belum punya akun
  const registerHref =
    callbackUrl !== '/'
      ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : '/register';

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#F7F2EA] p-4 sm:p-6">
      <div className="grid w-full max-w-[1280px] grid-cols-1 gap-5 lg:min-h-[680px] lg:grid-cols-[1.4fr_1fr]">
        {/* Panel Kiri: Sambutan */}
        <section className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-[#CE5C29] via-[#9C4522] to-[#582F1B] px-8 py-14 sm:px-14 md:px-16">
          <h1 className="font-serif text-4xl leading-tight text-white sm:text-5xl">
            Selamat datang.
            <br />
            <span className="italic text-[#EF8B55]">Lelah kah</span> hari ini?
          </h1>
          <p className="mt-4 text-xs leading-relaxed text-white/90 sm:text-sm">
            sedang lelahkah?
            <br />
            tuliskan ceritamu, hilangkan lelahmu
          </p>
        </section>

        {/* Panel Kanan: Form Login */}
        <section className="flex flex-col justify-center rounded-2xl border border-[#EFE8DE] bg-[#FDFBF8] px-8 py-12 sm:px-12 md:px-14">
          <div className="mx-auto w-full max-w-sm">
            {/* Logo */}
            <div className="flex justify-center">
              <Image
                src="/logo.png"
                alt="Logo LelahKah"
                width={140}
                height={40}
                className="h-10 w-auto object-contain"
                priority
              />
            </div>

            {/* Judul & Subjudul */}
            <h2 className="mt-5 text-center font-serif text-2xl text-[#2A1D18] sm:text-[26px]">
              Selamat Datang Kembali!
            </h2>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#6E5D54]">
              sedang lelahkah?
              <br />
              tuliskan ceritamu, hilangkan lelahmu
            </p>

            {loginNotice && (
              <p
                role="status"
                className="mt-6 rounded-lg border border-[#F2C79B] bg-[#FFF2E4] px-3 py-2 text-xs leading-relaxed text-[#8A4A1E]"
              >
                {loginNotice}
              </p>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-10 space-y-6">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-[#A95732]"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full border-b border-[#B9ABA0] bg-transparent py-2 text-sm text-[#2A1D18] outline-none transition-colors focus:border-[#BC5224]"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#A95732]"
                >
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border-b border-[#B9ABA0] bg-transparent py-2 pr-8 text-sm text-[#2A1D18] outline-none transition-colors focus:border-[#BC5224]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Sembunyikan password' : 'Lihat password'
                    }
                    className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-[#8C6D5E] transition-colors hover:text-[#2A1D18]"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-lg bg-[#FCEAE6] px-3 py-2 text-xs text-[#9E3223]"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 w-full cursor-pointer rounded-xl bg-[#BC5224] py-3 text-sm font-medium text-white transition-colors hover:bg-[#A3451C] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? 'Memproses...' : 'Masuk'}
              </button>
            </form>

            {/* Tautan Daftar */}
            <p className="mt-12 text-center text-xs text-[#5C4D46]">
              Belum punya akun?{' '}
              <Link
                href={registerHref}
                className="font-semibold text-[#2A1D18] hover:underline"
              >
                Daftar
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function Login() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen w-full items-center justify-center bg-[#F7F2EA]">
          <p className="text-sm text-[#6E5D54]">Memuat halaman...</p>
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}