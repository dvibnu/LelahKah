'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // 1. Ambil & validasi callbackUrl
  const rawCallbackUrl = searchParams.get('callbackUrl');
  const callbackUrl =
    rawCallbackUrl && rawCallbackUrl.startsWith('/') ? rawCallbackUrl : '/';

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const supabase = createClient();
      const trimmedUsername = username.trim();

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // Arahkan link verifikasi email ke /auth/confirm agar code ditukar menjadi session
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(callbackUrl)}`,
          data: {
            username: trimmedUsername,
            full_name: trimmedUsername,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          setErrorMessage('Email ini sudah terdaftar. Silakan langsung masuk.');
        } else {
          setErrorMessage(error.message);
        }
        return;
      }

      // 2. Jika auto-confirm aktif (langsung login), sinkronkan profil & redirect ke callbackUrl
      if (data.session && data.user) {
        await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            role: 'user',
          },
          { onConflict: 'id', ignoreDuplicates: true },
        );

        router.push(callbackUrl);
        router.refresh();
        return;
      }

      setSuccessMessage(
        'Pendaftaran berhasil! Silakan periksa email kamu untuk verifikasi akun.',
      );
      setUsername('');
      setEmail('');
      setPassword('');
    } catch {
      setErrorMessage('Terjadi kesalahan saat mendaftar. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Teruskan callbackUrl jika user berpindah ke halaman Login
  const loginHref =
    callbackUrl !== '/'
      ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : '/login';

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

        {/* Panel Kanan: Form Register */}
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
              Buat Akun Baru
            </h2>
            <p className="mt-2 text-center text-xs leading-relaxed text-[#6E5D54]">
              sedang lelahkah?
              <br />
              tuliskan ceritamu, hilangkan lelahmu
            </p>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="register-username"
                  className="block text-xs font-medium text-[#A95732]"
                >
                  Username
                </label>
                <input
                  id="register-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full border-b border-[#B9ABA0] bg-transparent py-2 text-sm text-[#2A1D18] outline-none transition-colors focus:border-[#BC5224]"
                />
              </div>

              <div>
                <label
                  htmlFor="register-email"
                  className="block text-xs font-medium text-[#A95732]"
                >
                  Email
                </label>
                <input
                  id="register-email"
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
                  htmlFor="register-password"
                  className="block text-xs font-medium text-[#A95732]"
                >
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="register-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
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

              {successMessage && (
                <p
                  role="status"
                  className="rounded-lg bg-[#EAF4EC] px-3 py-2 text-xs text-[#2B663B]"
                >
                  {successMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 w-full cursor-pointer rounded-xl bg-[#BC5224] py-3 text-sm font-medium text-white transition-colors hover:bg-[#A3451C] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? 'Memproses...' : 'Daftar'}
              </button>
            </form>

            {/* Tautan Masuk */}
            <p className="mt-10 text-center text-xs text-[#5C4D46]">
              Sudah punya akun?{' '}
              <Link
                href={loginHref}
                className="font-semibold text-[#2A1D18] hover:underline"
              >
                Masuk
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

// 5. Bungkus dengan Suspense agar aman saat next build
export default function Register() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen w-full items-center justify-center bg-[#F7F2EA]">
          <p className="text-sm text-[#6E5D54]">Memuat halaman...</p>
        </main>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}