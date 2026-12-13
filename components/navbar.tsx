'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LogOut, User } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [username, setUsername] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  const isHome = pathname === '/';
  const isCerita = pathname === '/cerita';
  const isKlinik = pathname === '/klinik';
  const isTempatTenang = pathname === '/tempattenang';

  useEffect(() => {
    const supabase = createClient();

    const extractUsername = (user: {
      email?: string;
      user_metadata?: Record<string, unknown>;
    }) => {
      const metaName =
        (user.user_metadata?.username as string) ||
        (user.user_metadata?.full_name as string);
      if (metaName && metaName.trim()) return metaName.trim();
      if (user.email) return user.email.split('@')[0];
      return 'Pengguna';
    };

    const loadUser = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setUsername(extractUsername(user));
        } else {
          setUsername(null);
        }
      } finally {
        setIsLoadingAuth(false);
      }
    };

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUsername(extractUsername(session.user));
      } else {
        setUsername(null);
      }
      setIsLoadingAuth(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Tutup dropdown saat klik di luar
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAuthClick = () => {
    if (pathname !== '/login' && pathname !== '/register') {
      router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
    } else {
      router.push('/login');
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUsername(null);
    setIsDropdownOpen(false);
    router.push('/');
    router.refresh();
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
              ? 'text-[#B65E2B] font-semibold border-b-2 border-[#B65E2B] pb-1'
              : 'hover:text-[#2A1D18]'
          }`}
          aria-current={isTempatTenang ? 'page' : undefined}
        >
          Tempat Tenang
        </Link>
      </nav>

      {/* Auth Button / User Dropdown */}
      {isLoadingAuth ? (
        <div className="h-10 w-32 animate-pulse rounded-full bg-[#E6DDD0]" />
      ) : username ? (
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-xs md:text-sm font-medium px-5 py-2.5 rounded-full transition-all shadow-sm cursor-pointer"
          >
            <User className="h-4 w-4 text-[#EF8B55]" />
            <span className="max-w-[140px] truncate">{username}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 z-50 mt-2 w-40 rounded-2xl border border-[#E5DEC9] bg-[#FDFBF8] p-1.5 shadow-lg">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[#9E3223] transition-colors hover:bg-[#FCEAE6] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAuthClick}
          className="bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-xs md:text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer"
        >
          Daftar / Masuk
        </button>
      )}
    </header>
  );
}