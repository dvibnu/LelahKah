'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, LogOut, Menu, User, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const NAV_LINKS = [
  { href: '/', label: 'Beranda' },
  { href: '/cerita', label: 'Cerita' },
  { href: '/klinik', label: 'Klinik' },
  { href: '/tempattenang', label: 'Tempat Tenang' },
] as const;

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B65E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F2EA]';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const headerRef = useRef<HTMLElement>(null);

  const [username, setUsername] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  // Menu disimpan bersama pathname-nya, sehingga otomatis tertutup saat
  // pengguna pindah halaman tanpa perlu setState di dalam useEffect.
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [openDropdownPath, setOpenDropdownPath] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const isMenuOpen = openMenuPath === pathname;
  const isDropdownOpen = openDropdownPath === pathname;

  const closeAll = () => {
    setOpenDropdownPath(null);
    setOpenMenuPath(null);
  };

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

  // Tutup saat klik di luar atau tekan Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        closeAll();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeAll();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled((prev) => {
        if (!prev && y > 24) return true;
        if (prev && y < 8) return false;
        return prev;
      });
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleAuthClick = () => {
    closeAll();
    if (pathname !== '/login' && pathname !== '/register') {
      // Saat masuk/daftar dari halaman cerita, minta editor memulihkan draf
      // catatan yang sedang ditulis setelah proses autentikasi selesai.
      const callbackUrl =
        pathname === '/cerita' ? '/cerita?restoreDraft=1' : pathname;
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
    } else {
      router.push('/login');
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUsername(null);
    closeAll();
    router.push('/');
    router.refresh();
  };

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 w-full transition-[background-color,box-shadow,padding] duration-300 ease-out ${
        isScrolled
          ? 'bg-transparent px-4 sm:px-6 md:px-10 shadow-none'
          : 'bg-[#F7F2EA]/90 px-0 shadow-[0_4px_12px_rgba(42,29,24,0.10)] backdrop-blur-md'
      }`}
    >
      <div
        className={`mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 border transition-[transform,background-color,border-color,box-shadow,border-radius,padding] duration-300 ease-out ${
          isScrolled
            ? 'translate-y-3 rounded-full border-[#E5DEC9]/90 bg-[#F7F2EA]/95 px-5 py-3 shadow-[0_10px_30px_rgba(42,29,24,0.12)] backdrop-blur-md md:px-10 md:py-3.5'
            : 'translate-y-0 rounded-none border-[#F7F2EA]/0 bg-transparent px-4 py-3 md:px-12 md:py-4 lg:px-16'
        }`}
      >
        {/* Logo */}
        <Link
          href="/"
          className={`flex shrink-0 items-center rounded-md ${focusRing}`}
          aria-label="LelahKah - Beranda"
        >
          <img
            src="/logo.png"
            alt="Logo LelahKah"
            className="h-7 w-auto object-contain md:h-10"
          />
        </Link>

        {/* Navigation Links - Desktop */}
        <nav
          aria-label="Navigasi utama"
          className="hidden min-[540px]:flex items-center gap-2 min-[540px]:gap-3 md:gap-10 lg:gap-12 text-[10px] md:text-xs font-medium tracking-wider uppercase text-[#5C4D46]"
        >
          {NAV_LINKS.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap rounded-none transition-colors ${focusRing} ${
                  isActive
                    ? 'text-[#2A1D18] font-semibold border-b-2 border-[#B65E2B] pb-1'
                    : 'hover:text-[#2A1D18]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Auth + Mobile Menu Toggle */}
        <div className="flex items-center gap-2">
          {isLoadingAuth ? (
            <div className="hidden h-9 w-20 animate-pulse rounded-full bg-[#E6DDD0] min-[540px]:block sm:h-10 sm:w-32" />
          ) : username ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdownPath(isDropdownOpen ? null : pathname);
                  setOpenMenuPath(null);
                }}
                aria-expanded={isDropdownOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-2 bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-[11px] sm:text-sm font-medium px-3 py-2 sm:px-5 sm:py-2.5 rounded-full transition-all shadow-sm cursor-pointer ${focusRing}`}
              >
                <User className="hidden h-4 w-4 text-[#EF8B55] sm:block" />
                <span className="max-w-[64px] truncate sm:max-w-[140px]">
                  {username}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    isDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isDropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-40 rounded-2xl border border-[#E5DEC9] bg-[#FDFBF8] p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium text-[#9E3223] transition-colors hover:bg-[#FCEAE6] cursor-pointer ${focusRing}`}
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
              className={`hidden min-[540px]:inline-flex items-center justify-center bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] text-xs md:text-sm font-medium px-7 py-3 rounded-full transition-all shadow-sm cursor-pointer whitespace-nowrap ${focusRing}`}
            >
              <span className="sm:hidden">Masuk</span>
              <span className="hidden sm:inline">Daftar / Masuk</span>
            </button>
          )}

          {/* Hamburger - hanya di bawah 540px */}
          <button
            type="button"
            onClick={() => {
              setOpenMenuPath(isMenuOpen ? null : pathname);
              setOpenDropdownPath(null);
            }}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-nav"
            aria-label={isMenuOpen ? 'Tutup menu' : 'Buka menu'}
            className={`min-[540px]:hidden inline-flex h-10 w-10 items-center justify-center rounded-full text-[#2A1D18] transition-colors hover:text-[#B65E2B] cursor-pointer ${focusRing}`}
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {isMenuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Navigasi utama (mobile)"
          className={`min-[540px]:hidden absolute top-full bg-[#F7F2EA] px-4 pb-4 pt-2 shadow-lg ${
            isScrolled
              ? 'inset-x-4 mt-4 rounded-2xl border border-[#E5DEC9]'
              : 'inset-x-0 border-b border-[#E5DEC9]'
          }`}
        >
          <ul className="flex flex-col">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpenMenuPath(null)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium transition-colors ${focusRing} ${
                      isActive
                        ? 'bg-[#F4EBDD] text-[#2A1D18] font-semibold'
                        : 'text-[#5C4D46] hover:bg-[#F4EBDD] hover:text-[#2A1D18]'
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-2 border-t border-[#E5DEC9] pt-3">
            {isLoadingAuth ? (
              <div className="h-11 w-full animate-pulse rounded-xl bg-[#E6DDD0]" />
            ) : username ? (
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-[#2A1D18]">
                  <User className="h-4 w-4 shrink-0 text-[#B65E2B]" />
                  <span className="truncate">{username}</span>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#9E3223] transition-colors hover:bg-[#FCEAE6] cursor-pointer ${focusRing}`}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAuthClick}
                className={`w-full min-h-[44px] rounded-xl bg-[#231712] px-4 text-sm font-medium text-[#EFEAE2] transition-colors hover:bg-[#3A271F] cursor-pointer ${focusRing}`}
              >
                Daftar / Masuk
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
