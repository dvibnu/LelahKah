'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquareQuote, MapPin, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { JSONContent } from '@tiptap/core';
import Navbar from './navbar';
import LoginWarningModal, {
  type LoginWarningVariant,
} from './notes/login-warning-modal';
import { createClient } from '@/lib/supabase/client';
import { getNoteSaveErrorMessage } from '@/lib/supabase/errors';

interface Clinic {
  id: number;
  name: string;
  highlightName: string;
  description: string;
  image: string;
  variant: 'maroon' | 'amber';
}

const CLINICS: Clinic[] = [
  {
    id: 1,
    name: 'Klinik',
    highlightName: 'Puchi',
    description:
      'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
    image:
      'https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=800&q=80',
    variant: 'maroon',
  },
  {
    id: 2,
    name: 'Klinik',
    highlightName: 'Puchi',
    description:
      'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
    image:
      'https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=800&q=80',
    variant: 'amber',
  },
  {
    id: 3,
    name: 'Klinik',
    highlightName: 'Puchi',
    description:
      'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
    image:
      'https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=800&q=80',
    variant: 'maroon',
  },
  {
    id: 4,
    name: 'Klinik',
    highlightName: 'Tenang',
    description:
      'Ruang aman untuk bercerita dengan psikolog profesional yang siap mendengarkan tanpa menghakimi.',
    image:
      'https://images.unsplash.com/photo-1527689368864-3a821dbccc34?auto=format&fit=crop&w=800&q=80',
    variant: 'amber',
  },
];

// Duplikasi 3x agar track selalu penuh dan looping nonstop mulus tanpa putus
const MARQUEE_CLINICS = [...CLINICS, ...CLINICS, ...CLINICS];

const CARD_WIDTH = 350; // Lebar tiap card (px)
const CARD_GAP = 28; // Jarak antar card (px)
const SINGLE_SET_WIDTH = CLINICS.length * (CARD_WIDTH + CARD_GAP);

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

const HOME_DRAFT_KEY = 'lelahkah_home_note_draft';

// Form Home memakai textarea, sedangkan kolom content_json menyimpan format
// Tiptap. Ubah teks polos menjadi dokumen Tiptap sederhana.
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
  const wasLoggedInRef = useRef(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] = useState<CardColor>('orange');

  const [userId, setUserId] = useState<string | null>(null);
  const [loginWarning, setLoginWarning] =
    useState<LoginWarningVariant | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Pantau status login & pulihkan draf setelah user berhasil login kembali.
  useEffect(() => {
    const supabase = createClient();

    const restoreDraft = (uid: string) => {
      const rawDraft = localStorage.getItem(HOME_DRAFT_KEY);
      if (!rawDraft) return;

      try {
        const draft = JSON.parse(rawDraft);
        const isValid =
          draft?.savedAt &&
          Date.now() - draft.savedAt < 24 * 60 * 60 * 1000;
        const belongsToUser =
          !draft?.ownerId || draft.ownerId === uid;

        if (isValid && belongsToUser) {
          const draftColor: CardColor = CARD_COLORS.some(
            (color) => color.value === draft.cardColor,
          )
            ? (draft.cardColor as CardColor)
            : 'orange';

          setNewTitle(draft.title ?? '');
          setNewContent(draft.content ?? '');
          setNewColor(draftColor);
          setSaveError(null);
          setIsModalOpen(true);
        }

        localStorage.removeItem(HOME_DRAFT_KEY);
      } catch {
        localStorage.removeItem(HOME_DRAFT_KEY);
      }
    };

    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        wasLoggedInRef.current = true;
        setUserId(user.id);
        restoreDraft(user.id);
      } else {
        setUserId(null);
      }
    };

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        wasLoggedInRef.current = true;
        setUserId(session.user.id);
        restoreDraft(session.user.id);
      } else {
        setUserId(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const supabase = createClient();

      // Cek sesi terbaru ke server, bukan hanya state userId.
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        // Simpan draf agar tulisan tidak hilang saat diarahkan ke login.
        localStorage.setItem(
          HOME_DRAFT_KEY,
          JSON.stringify({
            title: newTitle,
            content: newContent,
            cardColor: newColor,
            ownerId: userId,
            savedAt: Date.now(),
          }),
        );

        setLoginWarning(
          wasLoggedInRef.current ? 'session-expired' : 'guest',
        );
        return;
      }

      const now = new Date().toISOString();
      const finalTitle = newTitle.trim() || 'Catatan Tanpa Judul';

      const { error } = await supabase.from('private_notes').insert([
        {
          id: crypto.randomUUID(),
          user_id: user.id,
          title: finalTitle,
          content_json: plainTextToTiptap(newContent.trim()),
          plain_text: newContent.trim(),
          card_color: newColor,
          created_at: now,
          updated_at: now,
        },
      ]);

      if (error) {
        console.error('Gagal menyimpan catatan:', error);
        setSaveError(getNoteSaveErrorMessage(error));
        return;
      }

      localStorage.removeItem(HOME_DRAFT_KEY);
      setNewTitle('');
      setNewContent('');
      setNewColor('orange');
      setIsModalOpen(false);

      // Catatan tersimpan di tabel yang sama dengan halaman /cerita.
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
      // Batasi delta agar gerakan tidak loncat jika user sempat pindah tab
      const delta = Math.min(now - lastTime, 50);
      lastTime = now;

      // Kecepatan gerak nonstop ke kiri (px per detik) — ubah 75 sesuai selera
      const speed = 75;
      currentX -= (speed * delta) / 1000;

      // Reset posisi secara mulus setelah 1 set penuh terlewati
      if (currentX <= -SINGLE_SET_WIDTH) {
        currentX += SINGLE_SET_WIDTH;
      }

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${currentX}px, 0, 0)`;
      }

      // Hitung efek POP untuk card yang sedang berada di posisi utama (tengah layar)
      const containerLeft = containerRef.current
        ? containerRef.current.getBoundingClientRect().left
        : 0;
      const viewportCenter = window.innerWidth / 2;

      cardRefs.current.forEach((cardEl, idx) => {
        if (!cardEl) return;

        const cardCenter =
          containerLeft + currentX + idx * (CARD_WIDTH + CARD_GAP) + CARD_WIDTH / 2;
        const distance = Math.abs(viewportCenter - cardCenter);

        // Nilai 1 saat tepat di tengah, mengecil ke 0 saat menjauh hingga 420px
        const ratio = Math.max(0, 1 - distance / 420);
        // Kurva smoothstep agar efek pop terasa lembut & kenyal
        const smooth = ratio * ratio * (3 - 2 * ratio);

        const scale = 0.93 + smooth * 0.14; // 0.93 -> pop menjadi 1.07 di tengah
        const translateY = 8 - smooth * 22; // +8px -> terangkat ke -14px di tengah
        const opacity = 0.78 + smooth * 0.22; // 0.78 -> 1.0 di tengah

        cardEl.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scale})`;
        cardEl.style.opacity = `${opacity}`;
        cardEl.style.zIndex = `${Math.round(smooth * 10)}`;
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, []);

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
          {/* Lukisan Alam / Watercolor Background */}
          <img
            src="https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1800&q=85"
            alt="Lukisan pemandangan alam yang tenang"
            className="w-full h-full object-cover object-center"
          />
          {/* Gradient Overlay gelap di bagian bawah kiri agar teks terbaca jelas */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />

          {/* Hero Content */}
          <div className="absolute bottom-8 left-7 md:bottom-12 md:left-12 lg:bottom-14 lg:left-14 max-w-2xl text-white">
            <p className="text-[11px] md:text-xs uppercase tracking-[0.2em] text-white/85 font-medium mb-2.5">
              Ruang Cerita Yang Tenang
            </p>
            <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl leading-[1.12] font-normal">
              Selamat malam.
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

      {/* ================= SECTION: MASUK DAN TULISKAN CERITAMU ================= */}
      <section
        id="cerita"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start"
      >
        {/* Kolom Kiri */}
        <div className="lg:col-span-5 pt-2">
          <h2 className="font-serif text-4xl md:text-5xl leading-[1.15] text-[#2A1D18]">
            Masuk dan Tuliskan
            <br />
            <span className="text-[#B65E2B]">Ceritamu</span>
          </h2>
          <p className="mt-5 text-sm md:text-base text-[#6E5D55] leading-relaxed max-w-md">
            Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain.
            <br />
            Buat dirimu nyaman.
          </p>
        </div>

        {/* Kolom Kanan: 2 Kartu Catatan Berbingkai Oranye */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
          {[1, 2].map((item) => (
            <motion.div
              key={item}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.25 }}
              className="bg-[#F99B1C] p-4 pb-0 rounded-[2px] shadow-sm"
            >
              <div className="bg-white px-6 pt-5 pb-10 min-h-[340px] shadow-inner flex flex-col">
                {/* Handle bar abu-abu di bagian atas kertas */}
                <div className="w-28 h-1.5 bg-[#E5E5E5] rounded-full mx-auto mb-6" />

                <h3 className="font-serif text-base md:text-lg text-[#2A1D18] mb-3.5">
                  Catatan Tanpa Nama #{item}
                </h3>
                <p className="text-xs leading-[1.75] text-[#555555] text-justify font-normal">
                  Hari ini rasanya berjalan jauh lebih lambat dari biasanya. Banyak hal yang
                  ingin diceritakan, tapi sering kali bingung harus mulai dari mana. Di ruang ini,
                  setidaknya tidak ada tuntutan untuk selalu terlihat baik-baik saja. Semua beban
                  pikiran bisa diletakkan sementara waktu tanpa perlu khawatir dinilai oleh siapa
                  pun.
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ================= SECTION: KLINIK TERDEKAT (AUTO CAROUSEL KE KIRI + POP EFFECT) ================= */}
      <section id="klinik" className="py-14">
        <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 mb-8">
          <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
            <span className="text-[#B65E2B]">Klinik</span> Terdekat
          </h2>
          <p className="text-sm text-[#6E5D55] mt-2">
            Atasi lelahmu. Temukan klinik konseling terdekat
          </p>
        </div>

        {/* Container Carousel Bergerak Otomatis Nonstop ke Kiri */}
        <div ref={containerRef} className="relative w-full overflow-hidden py-12">
          <div
            ref={trackRef}
            style={{ gap: `${CARD_GAP}px` }}
            className="flex items-center w-max will-change-transform"
          >
            {MARQUEE_CLINICS.map((clinic, index) => {
              const isMaroon = clinic.variant === 'maroon';
              return (
                <div
                  key={`${clinic.id}-${index}`}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  style={{ width: `${CARD_WIDTH}px` }}
                  className={`relative shrink-0 rounded-2xl p-6 pb-14 shadow-xl will-change-transform ${
                    isMaroon
                      ? 'bg-[#6F2D27] text-[#F5EDE6] shadow-[#6F2D27]/25'
                      : 'bg-[#D59B52] text-[#2A1D18] shadow-[#D59B52]/25'
                  }`}
                >
                  {/* Gambar Konseling */}
                  <div className="w-full h-48 rounded-xl overflow-hidden mb-6">
                    <img
                      src={clinic.image}
                      alt={`${clinic.name} ${clinic.highlightName}`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Judul Klinik */}
                  <h3 className="font-serif text-2xl md:text-3xl tracking-tight">
                    {clinic.name}{' '}
                    <span className={isMaroon ? 'text-[#D59B52]' : 'text-[#8C3B2B]'}>
                      {clinic.highlightName}
                    </span>
                  </h3>

                  {/* Deskripsi */}
                  <p
                    className={`mt-3 text-xs leading-relaxed ${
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
        {/* Kolom Kiri: Peta dengan Marker Merah */}
        <div className="lg:col-span-7">
          <div className="relative w-full h-[340px] md:h-[420px] rounded-2xl overflow-hidden shadow-md border border-[#D8CFC2] bg-[#DCE6E8]">
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Equirectangular_projection_SW.jpg/1280px-Equirectangular_projection_SW.jpg"
              alt="Peta Lokasi Tempat Tenang"
              className="w-full h-full object-cover opacity-85 sepia-[.18]"
            />

            {/* Pin Lokasi Merah */}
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

        {/* Kolom Kanan: Deskripsi Peta */}
        <div className="lg:col-span-5">
          <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
            Peta <span className="text-[#B65E2B]">Tempat Tenang</span>
          </h2>
          <p className="text-sm text-[#6E5D55] mt-2">
            Atasi lelahmu. Temukan klinik konseling terdekat
          </p>

          <p className="mt-7 font-mono text-xs md:text-[13px] leading-[1.85] text-[#4A3D37] text-justify">
            Temukan titik ruang aman, taman kota yang teduh, sudut baca yang hening, hingga
            layanan konseling terdekat di sekitarmu. Setiap lokasi yang ditandai telah dipilih
            untuk membantumu mengambil jeda sejenak dari riuhnya rutinitas harian dan memulihkan
            energi dengan tenang.
          </p>

          <div className="mt-6 inline-flex items-center gap-2 text-xs md:text-sm font-medium text-[#B65E2B]">
            <MapPin className="w-4 h-4" />
            <span>Jelajahi titik tenang di sekitarmu</span>
          </div>
        </div>
      </section>
      {/* modal untuk catatan*/}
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
              {/* Header */}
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

              {/* Form */}
              <form onSubmit={handleSaveNote} className="space-y-4">
                {/* Pilihan Warna */}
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

                {/* Judul */}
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

                {/* Isi */}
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

                {/* Tombol Aksi */}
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

      <LoginWarningModal
        open={loginWarning !== null}
        variant={loginWarning ?? 'guest'}
        onClose={() => setLoginWarning(null)}
        onLogin={() =>
          router.push(
            `/login?callbackUrl=${encodeURIComponent('/?draft=1')}&reason=${
              loginWarning === 'session-expired' ? 'sesi-berakhir' : 'catatan'
            }`,
          )
        }
        onRegister={() =>
          router.push(
            `/register?callbackUrl=${encodeURIComponent('/?draft=1')}&reason=catatan`,
          )
        }
      />
    </div>
  );
}