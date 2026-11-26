'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();

  const isHome = pathname === '/';
  const isCerita = pathname === '/cerita';

  return (
    <header className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-6 flex items-center justify-between">
      {/* Logo */}
      <Link href="/" className="flex items-center">
        <img
          src="/logo.png"
          alt="Logo LelahKah"
          className="h-10 w-auto object-contain"
        />
      </Link>

      {/* Navigation Links */}
      <nav className="hidden md:flex items-center gap-10 lg:gap-12 text-xs font-medium tracking-wider uppercase text-[#5C4D46]">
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
        <Link href="/#klinik" className="hover:text-[#2A1D18] transition-colors">
          Klinik
        </Link>
        <Link
          href="/#tempat-tenang"
          className="hover:text-[#2A1D18] transition-colors"
        >
          Tempat Tenang
        </Link>
      </nav>

      {/* Auth Button */}
      <button className="bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-xs md:text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer">
        Daftar / Masuk
      </button>
    </header>
  );
}