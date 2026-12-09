'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  const isHome = pathname === '/';
  const isCerita = pathname === '/cerita';
  const isKlinik = pathname === '/klinik';
  const isTempatTenang = pathname === '/tempattenang';

  const handleAuthClick = () => {
    // Jika user klik tombol dari halaman selain /login atau /register, simpan rutenya
    if (pathname !== '/login' && pathname !== '/register') {
      router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
    } else {
      router.push('/login');
    }
  };

  return (
    <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-5 md:px-12 md:py-6 lg:px-16">
      {/* Logo */}
      <Link href="/" className="flex items-center">
        <img
          src="/logo.png"
          alt="Logo LelahKah"
          className="h-7 w-auto object-contain md:h-10"
        />
      </Link>

      {/* Navigation Links */}
      <nav className="hidden min-[540px]:flex items-center gap-2 min-[540px]:gap-3 md:gap-10 lg:gap-12 text-[8px] md:text-xs font-medium tracking-wider uppercase text-[#5C4D46]">
        <Link
          href="/"
          className={`transition-colors ${
            isHome
              ? 'text-[#2A1D18] font-semibold border-b-2 border-[#B65E2B] pb-1'
              : 'hover:text-[#2A1D18]'
          }`}
        >
          Beranda
        </Link>
        <Link
          href="/cerita"
          className={`transition-colors ${
            isCerita
              ? 'text-[#2A1D18] font-semibold border-b-2 border-[#B65E2B] pb-1'
              : 'hover:text-[#2A1D18]'
          }`}
        >
          Cerita
        </Link>
        <Link
          href="/klinik"
          className={`transition-colors ${
            isKlinik
              ? 'text-[#2A1D18] font-semibold border-b-2 border-[#B65E2B] pb-1'
              : 'hover:text-[#2A1D18]'
          }`}
          aria-current={isKlinik ? 'page' : undefined}
        >
          Klinik
        </Link>
        <Link
          href="/tempattenang"
          className={`transition-colors ${
            isTempatTenang
              ? 'text-[#B65E2B] font-semibold'
              : 'hover:text-[#2A1D18]'
          }`}
          aria-current={isTempatTenang ? 'page' : undefined}
        >
          Tempat Tenang
        </Link>
      </nav>

      {/* Auth Button */}
      <button
        type="button"
        onClick={handleAuthClick}
        className="bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-xs md:text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer"
      >
        Daftar / Masuk
      </button>
    </header>
  );
}