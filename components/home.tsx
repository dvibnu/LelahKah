'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquareQuote, MapPin, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { JSONContent } from '@tiptap/react';
import Navbar from './navbar';
import HomeLoggedIn from './home-logged-in';
import { DEFAULT_CLINIC_IMAGE } from './klinikcard';
import { createClient } from '@/lib/supabase/client';
import { assessRisk } from '@/lib/safety/risk';
import { getActiveClinics } from '@/lib/queries/klinik';

interface ClinicCardDisplay {
  id: string | number;
  name: string;
  highlightName: string;
  description: string;
  image: string;
  variant: 'maroon' | 'amber';
}

const FALLBACK_CLINICS: ClinicCardDisplay[] = [
  {
    id: 1,
    name: 'Klinik',
    highlightName: 'Puchi',
    description:
      'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
    image: DEFAULT_CLINIC_IMAGE,
    variant: 'maroon',
  },
  {
    id: 2,
    name: 'Klinik',
    highlightName: 'Tenang',
    description:
      'Ruang aman untuk bercerita dengan psikolog profesional yang siap mendengarkan tanpa menghakimi.',
    image: DEFAULT_CLINIC_IMAGE,
    variant: 'amber',
  },
  {
    id: 3,
    name: 'Klinik',
    highlightName: 'Pulih',
    description:
      'Layanan konseling psikologis dan pendampingan kesehatan mental dengan suasana hangat dan nyaman.',
    image: DEFAULT_CLINIC_IMAGE,
    variant: 'maroon',
  },
  {
    id: 4,
    name: 'Ruang',
    highlightName: 'Jeda',
    description:
      'Konsultasi kesehatan jiwa yang ramah, terjangkau, dan mendukung langkah pemulihanmu.',
    image: DEFAULT_CLINIC_IMAGE,
    variant: 'amber',
  },
];

const CARD_WIDTH = 350;
const CARD_GAP = 28;

const MAP_PINS = [
  { id: 1, top: '58%', left: '12%' },
  { id: 2, top: '42%', left: '34%' },
  { id: 3, top: '47%', left: '32%' },
  { id: 4, top: '50%', left: '47%' },
  { id: 5, top: '88%', left: '22%' },
  { id: 6, top: '68%', left: '91%' },
];

type CardColor = 'orange' | 'sage' | 'wine';

const CARD_COLORS: { value: CardColor; label: string; color: string }[] = [
  { value: 'orange', label: 'Orange', color: '#FF9B1B' },
  { value: 'sage', label: 'Sage', color: '#74815F' },
  { value: 'wine', label: 'Wine', color: '#84332F' },
];

const GUEST_NOTES_KEY = 'lelahkah_notes_guest';
const GUEST_EDITOR_DRAFT_KEY = 'lelahkah_editor_draft_guest';
const EDITOR_ACTIVE_KEY = 'lelahkah_editor_active';

// Catatan baru dari modal home menggantikan draf editor lama yang mungkin
// belum selesai, agar pengguna tidak diarahkan ke catatan lama di /cerita.
function clearPendingEditorDraft() {
  try {
    localStorage.removeItem(GUEST_EDITOR_DRAFT_KEY);
    sessionStorage.removeItem(EDITOR_ACTIVE_KEY);
  } catch {
    // Abaikan jika storage dibatasi
  }
}

function getWibGreeting(): string {
  const hourString = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());

  const hour = Number(hourString) % 24;

  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function plainTextToTiptap(text: string): JSONContent {
  return {
    type: 'doc',
    content: text.split('\n').map((line) =>
      line
        ? {
            type: 'paragraph',
            content: [{ type: 'text', text: line }],
          }
        : { type: 'paragraph' },
    ),
  };
}

export default function Home() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [greeting, setGreeting] = useState<string>('Selamat datang');
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [clinicList, setClinicList] =
    useState<ClinicCardDisplay[]>(FALLBACK_CLINICS);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] = useState<CardColor>('orange');

  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Perbarui sapaan waktu WIB secara otomatis setiap 30 detik
  useEffect(() => {
    const updateGreeting = () => setGreeting(getWibGreeting());

    // rAF agar render pertama tidak memicu hydration mismatch.
    const frame = requestAnimationFrame(updateGreeting);
    const interval = setInterval(updateGreeting, 30000);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(interval);
    };
  }, []);

  // Ambil data user login (opsional untuk sapaan) & klinik aktif dari Supabase
  useEffect(() => {
    const supabase = createClient();

    const loadUserAndClinics = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const displayName =
            (user.user_metadata?.username as string) ||
            (user.user_metadata?.full_name as string) ||
            user.email?.split('@')[0] ||
            null;
          setUserId(user.id);
          setUserName(displayName);
        } else {
          setUserId(null);
          setUserName(null);
        }
      } catch {
        setUserId(null);
        setUserName(null);
      }

      try {
        const activeClinics = await getActiveClinics();
        if (Array.isArray(activeClinics) && activeClinics.length > 0) {
          const mapped: ClinicCardDisplay[] = activeClinics
            .map((item, idx: number) => {
              const words = (item.name || 'Klinik Kesehatan').trim().split(' ');
              const firstWord = words[0];
              const restWords = words.slice(1).join(' ');
              const clinic = Array.isArray(item.clinics)
                ? item.clinics[0]
                : item.clinics;
              const facilityType =
                clinic?.facility_type || 'Layanan Kesehatan Mental';
              const cityLabel = item.city ? ` di ${item.city}` : '';
              const bpjsNote = clinic?.bpjs_accepted
                ? ' Menerima layanan BPJS Kesehatan.'
                : '';

              return {
                id: item.id,
                name: firstWord,
                highlightName: restWords,
                description: `${facilityType}${cityLabel}. ${
                  item.address || ''
                }${bpjsNote}`.trim(),
                image: item.image_url?.trim() || DEFAULT_CLINIC_IMAGE,
                variant: idx % 2 === 0 ? 'maroon' : 'amber',
              };
            });

          if (mapped.length > 0) {
            setClinicList(mapped);
          }
        }
      } catch {
        // Tetap gunakan FALLBACK_CLINICS jika gagal memuat
      }
    };

    loadUserAndClinics();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const displayName =
          (session.user.user_metadata?.username as string) ||
          (session.user.user_metadata?.full_name as string) ||
          session.user.email?.split('@')[0] ||
          null;
        setUserId(session.user.id);
        setUserName(displayName);
      } else {
        setUserId(null);
        setUserName(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const marqueeClinics = useMemo(
    () => [...clinicList, ...clinicList, ...clinicList],
    [clinicList]
  );
  const singleSetWidth = clinicList.length * (CARD_WIDTH + CARD_GAP);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const now = new Date().toISOString();
      const finalTitle = newTitle.trim() || 'Catatan Tanpa Judul';
      const contentJson = plainTextToTiptap(newContent.trim());

      // Jika belum login, simpan ke localStorage agar tetap bisa langsung dipakai
      if (!user) {
        const assessment = assessRisk(`${finalTitle}\n${newContent.trim()}`);
        const raw = localStorage.getItem(GUEST_NOTES_KEY);
        const existing = raw ? JSON.parse(raw) : [];
        const created = {
          id: crypto.randomUUID(),
          user_id: 'guest',
          title: finalTitle,
          content_json: contentJson,
          plain_text: newContent.trim(),
          card_color: newColor,
          created_at: now,
          updated_at: now,
          risk_level: assessment.level,
          risk_score: assessment.score,
          risk_categories: assessment.categories,
          risk_rules_version: assessment.rulesVersion,
          risk_checked_at: now,
          risk_acknowledged_at: null,
        };
        localStorage.setItem(
          GUEST_NOTES_KEY,
          JSON.stringify([created, ...existing])
        );

        setNewTitle('');
        setNewContent('');
        setNewColor('orange');
        setIsModalOpen(false);
        clearPendingEditorDraft();
        router.push('/cerita');
        return;
      }

      // Jika sudah login, simpan lewat API agar risiko dihitung server
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: finalTitle,
          content_json: contentJson,
          plain_text: newContent.trim(),
          card_color: newColor,
        }),
      });

      const result = (await response.json().catch(() => null)) as
        | { note?: unknown; error?: string }
        | null;

      if (!response.ok || !result?.note) {
        setSaveError(
          result?.error ?? 'Catatan gagal disimpan. Silakan coba lagi.'
        );
        return;
      }

      setNewTitle('');
      setNewContent('');
      setNewColor('orange');
      setIsModalOpen(false);
      clearPendingEditorDraft();

      router.push('/cerita');
      router.refresh();
    } catch (error) {
      console.error('Gagal menyimpan catatan:', error);
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan. Silakan coba lagi.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    let animationFrameId: number;
    let lastTime = performance.now();
    let currentX = 0;

    const animate = (now: number) => {
      const delta = Math.min(now - lastTime, 50);
      lastTime = now;

      const speed = 75;
      currentX -= (speed * delta) / 1000;

      if (singleSetWidth > 0 && currentX <= -singleSetWidth) {
        currentX += singleSetWidth;
      }

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${currentX}px, 0, 0)`;
      }

      const containerLeft = containerRef.current
        ? containerRef.current.getBoundingClientRect().left
        : 0;
      const viewportCenter = window.innerWidth / 2;

      cardRefs.current.forEach((cardEl, idx) => {
        if (!cardEl) return;

        const cardCenter =
          containerLeft +
          currentX +
          idx * (CARD_WIDTH + CARD_GAP) +
          CARD_WIDTH / 2;
        const distance = Math.abs(viewportCenter - cardCenter);

        const ratio = Math.max(0, 1 - distance / 420);
        const smooth = ratio * ratio * (3 - 2 * ratio);

        const scale = 0.93 + smooth * 0.14;
        const translateY = 8 - smooth * 22;
        const opacity = 0.78 + smooth * 0.22;

        cardEl.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scale})`;
        cardEl.style.opacity = `${opacity}`;
        cardEl.style.zIndex = `${Math.round(smooth * 10)}`;
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, [singleSetWidth]);

  return (
    <div className="min-h-screen bg-[#EFEAE2] text-[#2A1D18] selection:bg-[#D59B52]/30 overflow-x-clip font-sans">
      {/* ================= NAVBAR ================= */}
      <Navbar />

      {/* ================= HERO SECTION ================= */}
      <section className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 mt-2 py-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
          className="relative w-full h-[440px] md:h-[520px] lg:h-[560px] rounded-2xl overflow-hidden shadow-md bg-[#3D2E27]"
        >
          <img
            src="https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1800&q=85"
            alt="Lukisan pemandangan alam yang tenang"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />

          {/* Hero Content */}
          <div className="absolute bottom-8 left-7 md:bottom-12 md:left-12 lg:bottom-14 lg:left-14 max-w-2xl text-white">
            <p className="text-[11px] md:text-xs uppercase tracking-[0.2em] text-white/85 font-medium mb-2.5">
              Ruang Cerita Yang Tenang
            </p>
            <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl leading-[1.12] font-normal">
              {userName ? `${greeting}, ${userName}.` : `${greeting}.`}
              <br />
              <span className="italic text-[#E88D4F]">Lelah kah</span> hari ini?
            </h1>
            <p className="text-xs md:text-base text-white/85 mt-3.5 font-light">
              Cerita apa saja tanpa dihakimi. Semuanya bisa kamu hapus kapanpun.
            </p>

            <button
              onClick={() => {
                setSaveError(null);
                setIsModalOpen(true);
              }}
              className="mt-6 inline-flex items-center gap-2.5 bg-[#231712]/90 hover:bg-[#231712] text-[#EFEAE2] text-xs md:text-sm font-medium px-6 py-3 rounded-xl border border-white/15 backdrop-blur-sm transition-all cursor-pointer"
            >
              <MessageSquareQuote className="w-4 h-4 text-[#E88D4F]" />
              <span>Ceritakan Harimu</span>
            </button>
          </div>
        </motion.div>
      </section>

      {userId ? (
        <HomeLoggedIn
          userId={userId}
          onOpenCreateNote={() => {
            setSaveError(null);
            setIsModalOpen(true);
          }}
        />
      ) : (
        <>
          {/* ================= SECTION: MASUK DAN TULISKAN CERITAMU ================= */}
          <section
            id="cerita"
            className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
          >
        <div className="lg:col-span-5 pt-2">
          <h2 className="font-serif text-4xl md:text-5xl leading-[1.15] text-[#2A1D18]">
            Masuk dan Tuliskan
            <br />
            <span className="text-[#B65E2B]">Ceritamu</span>
          </h2>
          <p className="mt-5 text-sm md:text-base text-[#6E5D55] leading-relaxed max-w-md">
            Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar
            orang lain.
            <br />
            Buat dirimu nyaman.
          </p>

          <button
            type="button"
            onClick={() => router.push('/cerita?new=1')}
            className="mt-6 inline-flex items-center gap-2 text-xs md:text-sm font-medium text-[#B65E2B] hover:underline cursor-pointer"
          >
            <MessageSquareQuote className="w-4 h-4" />
            <span>Mulai tulis ceritamu →</span>
          </button>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
          {[1, 2].map((item) => (
            <motion.div
              key={item}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25 }}
              className="bg-[#F99B1C] p-4 pb-0 rounded-[2px] shadow-sm"
            >
              <div className="bg-white px-6 pt-5 pb-10 min-h-[340px] shadow-inner flex flex-col">
                <div className="w-28 h-1.5 bg-[#E5E5E5] rounded-full mx-auto mb-6" />

                <h3 className="font-serif text-base md:text-lg text-[#2A1D18] mb-3.5">
                  Catatan Tanpa Nama #{item}
                </h3>
                <p className="text-xs leading-[1.75] text-[#555555] text-justify font-normal">
                  Hari ini rasanya berjalan jauh lebih lambat dari biasanya.
                  Banyak hal yang ingin diceritakan, tapi sering kali bingung
                  harus mulai dari mana. Di ruang ini, setidaknya tidak ada
                  tuntutan untuk selalu terlihat baik-baik saja. Semua beban
                  pikiran bisa diletakkan sementara waktu tanpa perlu khawatir
                  dinilai oleh siapa pun.
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ================= SECTION: KLINIK TERDEKAT (AUTO CAROUSEL KE KIRI + POP EFFECT) ================= */}
      <section id="klinik" className="py-14">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
              <span className="text-[#B65E2B]">Klinik</span> Terdekat
            </h2>
            <p className="text-sm text-[#6E5D55] mt-2">
              Atasi lelahmu. Temukan klinik konseling terdekat
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/klinik')}
            className="inline-flex items-center gap-1.5 text-xs md:text-sm font-medium text-[#B65E2B] hover:underline cursor-pointer shrink-0"
          >
            <span>Telusuri lebih lanjut →</span>
          </button>
        </div>

        <div
          ref={containerRef}
          className="relative w-full overflow-hidden py-12"
        >
          <div
            ref={trackRef}
            style={{ gap: `${CARD_GAP}px` }}
            className="flex items-center w-max will-change-transform"
          >
            {marqueeClinics.map((clinic, index) => {
              const isMaroon = clinic.variant === 'maroon';
              return (
                <div
                  key={`${clinic.id}-${index}`}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  style={{ width: `${CARD_WIDTH}px` }}
                  onClick={() =>
                    router.push(
                      typeof clinic.id === 'string'
                        ? `/klinik/${clinic.id}`
                        : '/klinik'
                    )
                  }
                  className={`relative shrink-0 rounded-2xl p-6 pb-14 shadow-xl will-change-transform cursor-pointer ${
                    isMaroon
                      ? 'bg-[#6F2D27] text-[#F5EDE6] shadow-[#6F2D27]/25'
                      : 'bg-[#D59B52] text-[#2A1D18] shadow-[#D59B52]/25'
                  }`}
                >
                  <div className="w-full h-48 rounded-xl overflow-hidden mb-6">
                    <img
                      src={clinic.image}
                      alt={`${clinic.name} ${clinic.highlightName}`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <h3 className="font-serif text-2xl md:text-3xl leading-snug tracking-tight">
                    {clinic.name}
                    {clinic.highlightName ? (
                      <>
                        {' '}
                        <span
                          className={
                            isMaroon ? 'text-[#D59B52]' : 'text-[#8C3B2B]'
                          }
                        >
                          {clinic.highlightName}
                        </span>
                      </>
                    ) : null}
                  </h3>

                  <p
                    className={`mt-3 text-xs leading-relaxed line-clamp-3 ${
                      isMaroon ? 'text-[#E3D5CE]/85' : 'text-[#3D2B22]/85'
                    }`}
                  >
                    {clinic.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= SECTION: PETA TEMPAT TENANG ================= */}
      <section
        id="tempat-tenang"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center"
      >
        <div className="lg:col-span-7">
          <div
            onClick={() => router.push('/tempattenang')}
            className="relative w-full h-[340px] md:h-[420px] rounded-2xl overflow-hidden shadow-md border border-[#D8CFC2] bg-[#DCE6E8] cursor-pointer"
          >
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Equirectangular_projection_SW.jpg/1280px-Equirectangular_projection_SW.jpg"
              alt="Peta Lokasi Tempat Tenang"
              className="w-full h-full object-cover opacity-85 sepia-[.18]"
            />

            {MAP_PINS.map((pin) => (
              <div
                key={pin.id}
                style={{ top: pin.top, left: pin.left }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
              >
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-50" />
                <div className="relative w-7 h-7 bg-[#D92D20] rounded-full flex items-center justify-center shadow-md border-2 border-white">
                  <div className="w-2.5 h-2.5 bg-white rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
            Peta <span className="text-[#B65E2B]">Tempat Tenang</span>
          </h2>
          <p className="text-sm text-[#6E5D55] mt-2">
            Atasi lelahmu. Temukan tempat tenang terdekat
          </p>

          <p className="mt-7 font-mono text-xs md:text-[13px] leading-[1.85] text-[#4A3D37] text-justify">
            Temukan titik ruang aman, taman kota yang teduh, sudut baca yang
            hening, hingga layanan konseling terdekat di sekitarmu. Setiap
            lokasi yang ditandai telah dipilih untuk membantumu mengambil jeda
            sejenak dari riuhnya rutinitas harian dan memulihkan energi dengan
            tenang.
          </p>

          <button
            type="button"
            onClick={() => router.push('/tempattenang')}
            className="mt-6 inline-flex items-center gap-2 text-xs md:text-sm font-medium text-[#B65E2B] hover:underline cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>Jelajahi titik tenang di sekitarmu →</span>
          </button>
        </div>
      </section>
        </>
      )}

      {/* ================= MODAL BUAT CATATAN ================= */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 md:p-6"
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FAF7F2] w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl p-5 md:p-6 shadow-2xl border border-[#DDD3C6]"
            >
              <div className="flex items-start justify-between mb-5">
                <div>
                  <span className="text-[11px] uppercase tracking-widest text-[#B65E2B] font-semibold">
                    PRIVATE NOTES
                  </span>
                  <h3 className="font-serif text-2xl md:text-3xl text-[#2A1D18] mt-1">
                    Buat Catatan Baru
                  </h3>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-full hover:bg-[#EAE2D6] text-[#5C4D46] cursor-pointer"
                  aria-label="Tutup modal"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveNote} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-2">
                    Pilih Warna Catatan
                  </label>
                  <div className="flex gap-3">
                    {CARD_COLORS.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setNewColor(item.value)}
                        title={item.label}
                        aria-label={`Pilih warna ${item.label}`}
                        aria-pressed={newColor === item.value}
                        className={`w-9 h-9 rounded-full transition-all cursor-pointer ${
                          newColor === item.value
                            ? 'ring-2 ring-offset-2 ring-[#2A1D18] scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: item.color }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-1.5">
                    Judul Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: My Little Journal..."
                    className="w-full bg-white border border-[#DDD3C6] rounded-xl px-4 py-2.5 text-sm text-[#2A1D18] focus:outline-none focus:border-[#B65E2B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-1.5">
                    Isi Catatan
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    placeholder="Tuliskan semua yang ingin kamu ceritakan..."
                    className="w-full bg-white border border-[#DDD3C6] rounded-xl px-4 py-3 text-sm text-[#2A1D18] leading-relaxed focus:outline-none focus:border-[#B65E2B] resize-none"
                  />
                </div>

                {saveError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-[#FCEAE6] px-3 py-2 text-xs text-[#9E3223]"
                  >
                    {saveError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-full text-xs font-medium text-[#5C4D46] hover:bg-[#EAE2D6] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-6 py-2.5 rounded-full text-xs md:text-sm font-medium bg-[#281B15] hover:bg-[#493027] text-white transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSaving ? 'Menyimpan...' : 'Simpan Catatan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}