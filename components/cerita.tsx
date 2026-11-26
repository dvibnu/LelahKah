'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Heart, Lock, X, Sparkles } from 'lucide-react';
import Navbar from './navbar';

type Category =
  | 'Semua'
  | 'Pekerjaan'
  | 'Keluarga'
  | 'Hubungan'
  | 'Diri Sendiri'
  | 'Akademik'
  | 'Kehilangan';

interface Story {
  id: number;
  category: Exclude<Category, 'Semua'>;
  timeAgo: string;
  title: string;
  content: string;
  relates: number;
  isRelatableByMe?: boolean;
}

const CATEGORIES: Category[] = [
  'Semua',
  'Pekerjaan',
  'Keluarga',
  'Hubungan',
  'Diri Sendiri',
  'Akademik',
  'Kehilangan',
];

const CATEGORY_STYLES: Record<Exclude<Category, 'Semua'>, string> = {
  Pekerjaan: 'bg-[#F5E1CE] text-[#9A4A1C]',
  Keluarga: 'bg-[#F2DDD8] text-[#8F352E]',
  Hubungan: 'bg-[#EFE0E6] text-[#873B58]',
  'Diri Sendiri': 'bg-[#E3E7DC] text-[#455A38]',
  Akademik: 'bg-[#DFEAEE] text-[#2F5D6B]',
  Kehilangan: 'bg-[#E6E0DB] text-[#5A4B42]',
};

const INITIAL_STORIES: Story[] = [
  {
    id: 1,
    category: 'Pekerjaan',
    timeAgo: '15 menit lalu',
    title: 'Capek pura-pura selalu kuat di kantor',
    content:
      'Setiap hari datang paling pagi, pulang paling malam, tapi rasanya selalu kurang di mata atasan. Kadang cuma pengen cuti seminggu tanpa buka chat grup kerjaan sama sekali. Bukan malas, cuma energinya benar-benar habis.',
    relates: 28,
  },
  {
    id: 2,
    category: 'Diri Sendiri',
    timeAgo: '1 jam lalu',
    title: 'Merasa tertinggal dari teman sebaya',
    content:
      'Buka media sosial rasanya sesak lihat teman-teman sudah sampai di titik yang mereka impikan, sementara aku masih bingung besok mau melangkah ke mana. Aku tahu tiap orang punya waktunya sendiri, tapi malam ini rasanya berat banget.',
    relates: 45,
  },
  {
    id: 3,
    category: 'Keluarga',
    timeAgo: '3 jam lalu',
    title: 'Rumah yang nggak lagi terasa tenang',
    content:
      'Sebagai anak pertama, ekspektasi di pundak rasanya nggak pernah turun. Pengen banget sesekali ditanya "kamu capek nggak hari ini?" tanpa langsung disambung dengan tuntutan baru.',
    relates: 39,
  },
  {
    id: 4,
    category: 'Akademik',
    timeAgo: '5 jam lalu',
    title: 'Skripsi jalan di tempat, kepala penuh',
    content:
      'Revisi datang lagi padahal semalam sudah begadang sampai subuh. Takut ngecewain orang tua yang udah biayain kuliah. Semoga besok masih ada sisa tenaga buat buka laptop lagi.',
    relates: 31,
  },
  {
    id: 5,
    category: 'Hubungan',
    timeAgo: 'Kemarin',
    title: 'Masih bersama tapi terasa sendirian',
    content:
      'Komunikasi makin jarang dan setiap kali mau bahas perasaan malah dianggap terlalu sensitif. Bingung harus bertahan atau mulai belajar melepaskan pelan-pelan.',
    relates: 22,
  },
  {
    id: 6,
    category: 'Kehilangan',
    timeAgo: '2 hari lalu',
    title: 'Rindu yang nggak tahu harus dikirim ke mana',
    content:
      'Sudah hampir setahun berlalu, tapi setiap lewat tempat makan favoritnya, dada masih suka mendadak sesak. Ternyata berdamai dengan kehilangan itu butuh waktu jauh lebih lama dari yang orang bilang.',
    relates: 54,
  },
];

export default function Cerita() {
  const [stories, setStories] = useState<Story[]>(INITIAL_STORIES);
  const [activeCategory, setActiveCategory] = useState<Category>('Semua');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // State form tulis cerita baru
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] =
    useState<Exclude<Category, 'Semua'>>('Diri Sendiri');

  const filteredStories =
    activeCategory === 'Semua'
      ? stories
      : stories.filter((story) => story.category === activeCategory);

  const handleToggleRelate = (id: number) => {
    setStories((prev) =>
      prev.map((story) => {
        if (story.id !== id) return story;
        const alreadyRelated = !!story.isRelatableByMe;
        return {
          ...story,
          isRelatableByMe: !alreadyRelated,
          relates: alreadyRelated ? story.relates - 1 : story.relates + 1,
        };
      })
    );
  };

  const handleAddStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    const created: Story = {
      id: Date.now(),
      category: newCategory,
      timeAgo: 'Baru saja',
      title: newTitle.trim() || 'Catatan Tanpa Nama',
      content: newContent.trim(),
      relates: 1,
      isRelatableByMe: true,
    };

    setStories([created, ...stories]);
    setNewTitle('');
    setNewContent('');
    setIsModalOpen(false);
    setActiveCategory('Semua');
  };

  return (
    <div className="min-h-screen bg-[#EFEAE2] text-[#2A1D18] selection:bg-[#D59B52]/30 font-sans pb-24">
      {/* ================= NAVBAR ================= */}
      <Navbar />

      {/* ================= HEADER CERITA ================= */}
      <section className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 pt-8 pb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DDD3C6] pb-10">
          <div className="max-w-2xl">
            <p className="text-[11px] md:text-xs uppercase tracking-[0.2em] text-[#B65E2B] font-semibold mb-3">
              Ruang Cerita Anonim
            </p>
            <h1 className="font-serif text-4xl md:text-5xl lg:text-[54px] leading-[1.12] text-[#2A1D18]">
              Cerita Orang-Orang
              <br />
              <span className="italic text-[#B65E2B]">yang Lelah</span>
            </h1>
            <p className="mt-4 text-sm md:text-base text-[#6E5D55] leading-relaxed">
              Semua anonim. Tanpa nama, tanpa komentar, tanpa penilaian. Kadang
              cukup tahu kamu nggak sendirian.
            </p>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="self-start md:self-end inline-flex items-center gap-2.5 bg-[#B65E2B] hover:bg-[#9E4E21] text-[#FAF7F2] text-sm font-medium px-6 py-3.5 rounded-full shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tulis Ceritamu</span>
          </button>
        </div>

        {/* ================= FILTER KATEGORI ================= */}
        <div className="flex items-center gap-2.5 flex-wrap pt-7">
          {CATEGORIES.map((category) => {
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                onClick={() => setActiveCategory(category)}
                className={`px-5 py-2 rounded-full text-xs md:text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#231712] text-[#EFEAE2] shadow-sm'
                    : 'bg-[#FAF7F2] text-[#5C4D46] border border-[#DDD3C6] hover:border-[#B65E2B] hover:text-[#2A1D18]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* ================= GRID KARTU CERITA ================= */}
      <section className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16">
        {filteredStories.length === 0 ? (
          <div className="bg-[#FAF7F2] border border-[#E4DCD2] rounded-2xl p-12 text-center">
            <p className="font-serif text-xl text-[#2A1D18]">
              Belum ada cerita di kategori ini.
            </p>
            <p className="text-sm text-[#6E5D55] mt-2">
              Jadilah yang pertama meletakkan bebanmu di sini secara anonim.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7">
            {filteredStories.map((story, idx) => (
              <motion.article
                key={story.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className="bg-[#FAF7F2] border border-[#E4DCD2] rounded-2xl p-6 md:p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  {/* Baris Atas: Badge Kategori & Waktu */}
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <span
                      className={`text-[11px] uppercase tracking-wider font-semibold px-3 py-1 rounded-full ${
                        CATEGORY_STYLES[story.category]
                      }`}
                    >
                      {story.category}
                    </span>
                    <span className="text-xs text-[#8C7B72]">
                      {story.timeAgo}
                    </span>
                  </div>

                  {/* Judul & Isi Cerita */}
                  <h2 className="font-serif text-xl md:text-2xl text-[#2A1D18] leading-snug mb-3">
                    {story.title}
                  </h2>
                  <p className="text-sm text-[#544640] leading-[1.8] font-normal">
                    {story.content}
                  </p>
                </div>

                {/* Footer Kartu: Reaksi Empati & Info Privasi */}
                <div className="mt-6 pt-4 border-t border-[#ECE4D9] flex items-center justify-between">
                  <button
                    onClick={() => handleToggleRelate(story.id)}
                    className={`inline-flex items-center gap-2 text-xs font-medium px-3.5 py-2 rounded-full border transition-all cursor-pointer ${
                      story.isRelatableByMe
                        ? 'bg-[#F5E1CE] border-[#D59B52] text-[#9A4A1C]'
                        : 'bg-white border-[#E4DCD2] text-[#6E5D55] hover:border-[#B65E2B] hover:text-[#2A1D18]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        story.isRelatableByMe
                          ? 'fill-[#B65E2B] text-[#B65E2B]'
                          : ''
                      }`}
                    />
                    <span>Aku juga ngerasain ({story.relates})</span>
                  </button>

                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9A8A80]">
                    <Lock className="w-3 h-3" />
                    Anonim
                  </span>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </section>

      {/* ================= MODAL TULIS CERITA ================= */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FAF7F2] w-full max-w-xl rounded-2xl p-6 md:p-8 shadow-2xl border border-[#DDD3C6]"
            >
              <div className="flex items-start justify-between mb-5">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#B65E2B] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    100% Anonim
                  </span>
                  <h3 className="font-serif text-2xl md:text-3xl text-[#2A1D18] mt-1">
                    Ceritakan Apa yang Kamu Rasakan
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 rounded-full hover:bg-[#EAE2D6] text-[#5C4D46] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddStory} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-1.5">
                    Pilih Topik
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                      <button
                        type="button"
                        key={cat}
                        onClick={() =>
                          setNewCategory(cat as Exclude<Category, 'Semua'>)
                        }
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          newCategory === cat
                            ? 'bg-[#231712] text-[#EFEAE2]'
                            : 'bg-white border border-[#DDD3C6] text-[#5C4D46] hover:border-[#B65E2B]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-1.5">
                    Judul Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: Hari ini rasanya berat banget..."
                    className="w-full bg-white border border-[#DDD3C6] rounded-xl px-4 py-2.5 text-sm text-[#2A1D18] focus:outline-none focus:border-[#B65E2B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5C4D46] mb-1.5">
                    Ceritamu
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    placeholder="Tuliskan semuanya di sini. Nggak akan ada yang menghakimi..."
                    className="w-full bg-white border border-[#DDD3C6] rounded-xl px-4 py-3 text-sm text-[#2A1D18] leading-relaxed focus:outline-none focus:border-[#B65E2B] resize-none"
                  />
                </div>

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
                    className="px-6 py-2.5 rounded-full text-xs md:text-sm font-medium bg-[#231712] hover:bg-[#3A271F] text-[#EFEAE2] transition-all cursor-pointer"
                  >
                    Kirim Anonim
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