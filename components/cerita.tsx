
'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X } from 'lucide-react';
import Navbar from './navbar';

// ==========================================
// 1. TYPE DAN INTERFACE
// ==========================================

type CardColor = 'orange' | 'sage' | 'wine';

interface Note {
  id: string;
  user_id: string;
  title: string;
  content_json: Record<string, unknown>;
  plain_text: string;
  card_color: CardColor;
  created_at: string;
  updated_at: string;
}

// ==========================================
// 2. KONFIGURASI WARNA KARTU
// ==========================================

const NOTE_COLOR_STYLES: Record<CardColor, string> = {
  orange: 'bg-[#FF9B1B]',
  sage: 'bg-[#74815F]',
  wine: 'bg-[#84332F]',
};

const CARD_COLORS: {
  value: CardColor;
  label: string;
  color: string;
}[] = [
  { value: 'orange', label: 'Orange', color: '#FF9B1B' },
  { value: 'sage', label: 'Sage', color: '#74815F' },
  { value: 'wine', label: 'Wine', color: '#84332F' },
];

// ID dummy untuk keperluan mockup frontend
const MOCK_USER_ID =
  '550e8400-e29b-41d4-a716-446655440000';

// ==========================================
// 3. INITIAL NOTES / DATA DUMMY
// ==========================================

const INITIAL_NOTES: Note[] = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    user_id: MOCK_USER_ID,
    title: 'My Love, Mr. Lee',
    content_json: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
            },
          ],
        },
      ],
    },
    plain_text:
      'Tuliskan kisahmu disini. Privasi terjaga. Tanpa hakiman, komentar orang lain. Buat dirimu nyaman.',
    card_color: 'orange',
    created_at: '2026-06-26T10:30:00+07:00',
    updated_at: '2026-06-26T10:30:00+07:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    user_id: MOCK_USER_ID,
    title: 'Duh, Capek ni',
    content_json: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'aku suka dia, dia suka aku. tapi aku takut dia nggak suka aku. aku takut dia nggak suka aku.',
            },
          ],
        },
      ],
    },
    plain_text:
      'aku suka dia, dia suka aku. tapi aku takut dia nggak suka aku. aku takut dia nggak suka aku.',
    card_color: 'sage',
    created_at: '2026-06-25T14:20:00+07:00',
    updated_at: '2026-06-25T14:20:00+07:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440003',
    user_id: MOCK_USER_ID,
    title: 'My Future Self',
    content_json: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Semoga ketika kamu membaca ini, kamu sudah lebih bahagia dan bangga terhadap dirimu sendiri. Terima kasih sudah bertahan sejauh ini.',
            },
          ],
        },
      ],
    },
    plain_text:
      'Semoga ketika kamu membaca ini, kamu sudah lebih bahagia dan bangga terhadap dirimu sendiri. Terima kasih sudah bertahan sejauh ini.',
    card_color: 'wine',
    created_at: '2026-06-24T09:15:00+07:00',
    updated_at: '2026-06-24T09:15:00+07:00',
    },
];

// ==========================================
// 4. HELPER UNTUK MEMBUAT JSON KONTEN
// ==========================================

const createContentJson = (
  text: string
): Record<string, unknown> => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({
    type: 'paragraph',
    content: line
      ? [{ type: 'text', text: line }]
      : [],
  })),
});

// ==========================================
// 5. KOMPONEN UTAMA
// ==========================================

export default function Cerita() {
  const [notes, setNotes] = useState<Note[]>(INITIAL_NOTES);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Form tambah catatan
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] =
    useState<CardColor>('orange');

  // Nama pengguna
  const userName = 'Madeleine';

  // ==========================================
  // 6. PENCARIAN CATATAN
  // ==========================================

  const filteredNotes = notes.filter((note) =>
    `${note.title} ${note.plain_text}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  // ==========================================
  // 7. MENAMBAHKAN CATATAN
  // ==========================================

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();

    if (!newContent.trim()) return;

    const now = new Date().toISOString();

    const created: Note = {
      id: crypto.randomUUID(),
      user_id: MOCK_USER_ID,
      title: newTitle.trim() || 'Catatan Tanpa Judul',
      content_json: createContentJson(newContent.trim()),
      plain_text: newContent.trim(),
      card_color: newColor,
      created_at: now,
      updated_at: now,
    };

    setNotes((prev) => [created, ...prev]);

    setNewTitle('');
    setNewContent('');
    setNewColor('orange');

    setIsModalOpen(false);
    setSearchTerm('');
    setIsSearchOpen(false);
  };

  // ==========================================
  // 8. TAMPILAN HALAMAN
  // ==========================================

  return (
    <div className="
      min-h-screen
      bg-[#F4EBDD]
      text-[#2A1D18]
      font-sans
      pb-12
    ">

      {/* ================= NAVBAR ================= */}

      <Navbar />

      <main className="
        w-full
        max-w-[1440px]
        mx-auto
        px-6
      ">

        {/* ================= HERO SECTION ================= */}

        <section
          className="
            relative
            w-full
            h-[284px]
            overflow-hidden
            rounded-xl
            shadow-lg
            bg-cover
            bg-center
          "
          style={{
            backgroundImage:
              "url('/cerita.jpg')",
          }}
        >

          {/* Overlay */}
          <div className="
            absolute
            inset-0
            bg-black/25
          " />

          {/* Hero Content */}
          <div className="
            relative
            z-10
            flex
            h-full
            flex-col
            items-center
            justify-center
            text-center
            px-4
          ">

            <h1 className="
              font-serif
              text-[28px]
              md:text-4xl
              text-white
              mb-3
            ">
              <span className="
                bg-black/15
                px-2
                py-1
                text-[#D36A32]
              ">
                Hai
              </span>
              {' '}
              {userName}!
            </h1>

            <p className="
              max-w-md
              text-[9px]
              md:text-sm
              text-white
              leading-relaxed
              mb-4
            ">
              Mari mulai tulis kisahmu disini.
              Temukan ketenangan dengan
              menuliskan pikiran.
            </p>

            <button
              onClick={() => setIsModalOpen(true)}
              className="
                inline-flex
                items-center
                gap-2
                rounded-full
                bg-[#281B15]
                hover:bg-[#493027]
                text-white
                px-4
                py-2
                text-[9px]
                font-medium
                transition-all
                cursor-pointer
              "
            >
              <Plus size={13} />
              BUAT CATATAN
            </button>

          </div>

        </section>

        {/* ================= HEADING & SEARCH ================= */}

        <section className="mt-6">

          <div className="
            flex
            items-center
            justify-between
          ">

            <h2 className="
              font-serif
              text-2xl
              md:text-3xl
              text-[#2A1D18]
            ">
              Catatan{' '}
              <span className="text-[#C75A23]">
                Anda
              </span>
            </h2>

            <button
              onClick={() => {
                setIsSearchOpen(!isSearchOpen);
                setSearchTerm('');
              }}
              className="
                text-[#C75A23]
                hover:text-[#9E4E21]
                transition-colors
                cursor-pointer
              "
              aria-label="Cari catatan"
            >
              <Search size={23} />
            </button>

          </div>

          {/* Search Input */}
          <AnimatePresence>
            {isSearchOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) =>
                    setSearchTerm(e.target.value)
                  }
                  placeholder="Cari catatan..."
                  className="
                    mt-4
                    w-full
                    rounded-lg
                    border
                    border-[#D8CABB]
                    bg-[#FAF7F2]
                    px-4
                    py-3
                    text-sm
                    text-[#2A1D18]
                    outline-none
                    focus:border-[#C75A23]
                  "
                />
              </motion.div>
            )}
          </AnimatePresence>

        </section>

        {/* ================= GRID KARTU CATATAN ================= */}

        <section className="mt-6">

          {filteredNotes.length === 0 ? (

            <div className="
              py-12
              text-center
              text-[#6E5D55]
            ">
              <p className="font-serif text-xl">
                Catatan tidak ditemukan.
              </p>

              <p className="text-sm mt-2">
                Coba gunakan kata kunci lainnya.
              </p>
            </div>

          ) : (

            <div className="
              grid
              grid-cols-1
              min-[520px]:grid-cols-3
              gap-3
              md:gap-4
            ">

              {filteredNotes.map((note, idx) => {

                const hasContent =
                  note.title.trim() !== '' ||
                  note.plain_text.trim() !== '';

                return (
                  <motion.article
                    key={note.id}
                    initial={{
                      opacity: 0,
                      y: 12,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    transition={{
                      duration: 0.35,
                      delay: idx * 0.05,
                    }}
                    className={`
                      ${NOTE_COLOR_STYLES[note.card_color]}
                      min-h-[251px]
                      rounded-xl
                      p-[10px]
                      shadow-lg
                      overflow-hidden
                      transition-shadow
                      hover:shadow-xl
                    `}
                  >

                    {hasContent && (
                      <>

                        {/* Preview Catatan */}
                        <div className="
                          h-[124px]
                          w-[95%]
                          max-w-md
                          mx-auto
                          bg-white
                          p-2
                          overflow-hidden
                          mt-2.5
                          mb-3
                        ">

                          {/* Dekorasi titik */}
                          <div className="flex justify-center gap-1.5 mb-2">

                            {[0, 1, 2].map((i) => (
                              <span
                                key={i}
                                className={`
                                  w-2
                                  h-2
                                  rounded-full
                                  ${NOTE_COLOR_STYLES[note.card_color]}
                                `}
                              />
                            ))}

                          </div>

                          {/* Isi Preview */}
                          <p className="
                            font-mono
                            text-[8px]
                            leading-[1.3]
                            text-[#39302A]
                            text-justify
                            whitespace-pre-wrap
                            line-clamp-10
                          ">
                            {note.plain_text}
                          </p>

                        </div>

                        {/* Judul Catatan */}
                        <h3 className="
                          font-serif
                          text-base
                          text-[#2A1D18]
                          leading-tight
                        ">
                          {note.title}
                        </h3>

                        {/* Tanggal */}
                        <p className="
                          text-[7px]
                          text-[#3A302A]
                          mt-1
                        ">
                          {new Date(
                            note.created_at
                          ).toLocaleDateString('id-ID')}
                        </p>

                      </>
                    )}

                  </motion.article>
                );
              })}

            </div>

          )}

        </section>

      </main>

      {/* ================= MODAL BUAT CATATAN ================= */}

      <AnimatePresence>
        {isModalOpen && (

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="
              fixed
              inset-0
              z-50
              bg-black/50
              backdrop-blur-sm
              flex
              items-center
              justify-center
              p-4
            "
            onClick={() => setIsModalOpen(false)}
          >

            <motion.div
              initial={{
                opacity: 0,
                scale: 0.95,
                y: 12,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                scale: 0.95,
                y: 12,
              }}
              onClick={(e) => e.stopPropagation()}
              className="
                bg-[#FAF7F2]
                w-full
                max-w-xl
                rounded-2xl
                p-6
                md:p-8
                shadow-2xl
                border
                border-[#DDD3C6]
              "
            >

              {/* Modal Header */}
              <div className="
                flex
                items-start
                justify-between
                mb-5
              ">

                <div>

                  <span className="
                    text-[11px]
                    uppercase
                    tracking-widest
                    text-[#B65E2B]
                    font-semibold
                  ">
                    PRIVATE NOTES
                  </span>

                  <h3 className="
                    font-serif
                    text-2xl
                    md:text-3xl
                    text-[#2A1D18]
                    mt-1
                  ">
                    Buat Catatan Baru
                  </h3>

                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="
                    p-2
                    rounded-full
                    hover:bg-[#EAE2D6]
                    text-[#5C4D46]
                    cursor-pointer
                  "
                  aria-label="Tutup modal"
                >
                  <X size={20} />
                </button>

              </div>

              {/* Form */}
              <form
                onSubmit={handleAddNote}
                className="space-y-4"
              >

                {/* Pilihan Warna */}
                <div>

                  <label className="
                    block
                    text-xs
                    font-medium
                    text-[#5C4D46]
                    mb-2
                  ">
                    Pilih Warna Catatan
                  </label>

                  <div className="flex gap-3">

                    {CARD_COLORS.map((item) => (

                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          setNewColor(item.value)
                        }
                        title={item.label}
                        aria-label={`Pilih warna ${item.label}`}
                        aria-pressed={newColor === item.value}
                        className={`
                          w-9
                          h-9
                          rounded-full
                          transition-all
                          cursor-pointer
                          ${newColor === item.value
                            ? 'ring-2 ring-offset-2 ring-[#2A1D18] scale-110'
                            : 'hover:scale-105'
                          }
                        `}
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                    ))}

                  </div>

                </div>

                {/* Judul */}
                <div>

                  <label className="
                    block
                    text-xs
                    font-medium
                    text-[#5C4D46]
                    mb-1.5
                  ">
                    Judul Catatan (Opsional)
                  </label>

                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) =>
                      setNewTitle(e.target.value)
                    }
                    placeholder="Contoh: My Little Journal..."
                    className="
                      w-full
                      bg-white
                      border
                      border-[#DDD3C6]
                      rounded-xl
                      px-4
                      py-2.5
                      text-sm
                      text-[#2A1D18]
                      focus:outline-none
                      focus:border-[#B65E2B]
                    "
                  />

                </div>

                {/* Isi Catatan */}
                <div>

                  <label className="
                    block
                    text-xs
                    font-medium
                    text-[#5C4D46]
                    mb-1.5
                  ">
                    Isi Catatan
                  </label>

                  <textarea
                    rows={6}
                    required
                    value={newContent}
                    onChange={(e) =>
                      setNewContent(e.target.value)
                    }
                    placeholder="Tuliskan semua yang ingin kamu ceritakan..."
                    className="
                      w-full
                      bg-white
                      border
                      border-[#DDD3C6]
                      rounded-xl
                      px-4
                      py-3
                      text-sm
                      text-[#2A1D18]
                      leading-relaxed
                      focus:outline-none
                      focus:border-[#B65E2B]
                      resize-none
                    "
                  />

                </div>

                {/* Tombol Aksi */}
                <div className="
                  flex
                  items-center
                  justify-end
                  gap-3
                  pt-2
                ">

                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="
                      px-5
                      py-2.5
                      rounded-full
                      text-xs
                      font-medium
                      text-[#5C4D46]
                      hover:bg-[#EAE2D6]
                      cursor-pointer
                    "
                  >
                    Batal
                  </button>

                  <button
                    type="submit"
                    className="
                      px-6
                      py-2.5
                      rounded-full
                      text-xs
                      md:text-sm
                      font-medium
                      bg-[#281B15]
                      hover:bg-[#493027]
                      text-white
                      transition-all
                      cursor-pointer
                    "
                  >
                    Simpan Catatan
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