'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Navbar from './navbar';
import NoteEditor from './notes/note-editor';
import LoginWarningModal, {
  type LoginWarningVariant,
} from './notes/login-warning-modal';
import type { JSONContent } from '@tiptap/core';
import { createClient } from '@/lib/supabase/client';
import { getNoteSaveErrorMessage } from '@/lib/supabase/errors';

type CardColor = 'orange' | 'sage' | 'wine';

interface Note {
  id: string;
  user_id: string;
  title: string;
  content_json: JSONContent;
  plain_text: string;
  card_color: CardColor;
  created_at: string;
  updated_at: string;
}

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

const DRAFT_KEY = 'lelahkah_note_draft';

export default function Cerita() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('Teman');
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState<boolean>(true);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [newColor, setNewColor] = useState<CardColor>('orange');

  const [loginWarning, setLoginWarning] =
    useState<LoginWarningVariant | null>(null);
  const [draftContent, setDraftContent] = useState<JSONContent | undefined>();
  const [saveError, setSaveError] = useState<string | null>(null);

  // Ambil data user login & catatan miliknya sendiri
  useEffect(() => {
    const supabase = createClient();

    const initCerita = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        // Tamu tetap boleh melihat halaman; peringatan login muncul saat
        // mereka mencoba membuat catatan.
        if (!user) {
          setUserId(null);
          setNotes([]);
          return;
        }

        setUserId(user.id);
        const displayName =
          (user.user_metadata?.username as string) ||
          (user.user_metadata?.full_name as string) ||
          user.email?.split('@')[0] ||
          'Teman';
        setUserName(displayName);

        // Coba ambil catatan milik user ini dari tabel 'notes' di Supabase
        let loadedNotes: Note[] = [];
        const { data: dbNotes, error } = await supabase
          .from('private_notes')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && dbNotes) {
          loadedNotes = dbNotes as Note[];
        } else {
          if (error) console.error('Gagal memuat catatan dari Supabase:', error);

          // Fallback ke penyimpanan lokal per user_id (kosong jika user baru)
          const saved = localStorage.getItem(`lelahkah_notes_${user.id}`);
          loadedNotes = saved ? (JSON.parse(saved) as Note[]) : [];
        }

        setNotes(loadedNotes);

        // Pulihkan draf yang sempat disimpan saat sesi habis.
        const rawDraft = localStorage.getItem(DRAFT_KEY);

        if (rawDraft) {
          try {
            const draft = JSON.parse(rawDraft);
            const isValid =
              draft?.savedAt &&
              Date.now() - draft.savedAt < 24 * 60 * 60 * 1000;
            const belongsToUser =
              !draft?.ownerId || draft.ownerId === user.id;

            if (isValid && belongsToUser) {
              const draftColor: CardColor = CARD_COLORS.some(
                (color) => color.value === draft.cardColor,
              )
                ? (draft.cardColor as CardColor)
                : 'orange';

              setNewTitle(draft.title ?? '');
              setNewColor(draftColor);
              setDraftContent(draft.contentJson);

              const targetNote = draft.editingId
                ? loadedNotes.find((note) => note.id === draft.editingId) ??
                  null
                : null;

              setEditingNote(targetNote);
              setIsEditorOpen(true);
            }

            localStorage.removeItem(DRAFT_KEY);
          } catch {
            localStorage.removeItem(DRAFT_KEY);
          }
        }
      } catch {
        setNotes([]);
      } finally {
        setIsLoadingNotes(false);
      }
    };

    initCerita();
  }, [router]);

  const syncLocalBackup = (uid: string, updatedNotes: Note[]) => {
    localStorage.setItem(`lelahkah_notes_${uid}`, JSON.stringify(updatedNotes));
  };

  const openNewNote = () => {
    if (isLoadingNotes) return;

    if (!userId) {
      setLoginWarning('guest');
      return;
    }

    setSaveError(null);
    setDraftContent(undefined);
    setEditingNote(null);
    setNewTitle('');
    setNewColor('orange');
    setIsEditorOpen(true);
  };

  const openEditNote = (note: Note) => {
    setSaveError(null);
    setDraftContent(undefined);
    setEditingNote(note);
    setNewTitle(note.title);
    setNewColor(note.card_color);
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    setSaveError(null);
    setDraftContent(undefined);
    setIsEditorOpen(false);
    setEditingNote(null);
  };

  const filteredNotes = notes.filter((note) =>
    `${note.title} ${note.plain_text}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  const handleSaveNote = async (
    contentJson: JSONContent,
    plainText: string
  ) => {
    if (!plainText.trim()) return;

    setSaveError(null);
    const supabase = createClient();

    // Cek sesi ke server, bukan hanya mengandalkan state userId.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      // Simpan draf agar tulisan tidak hilang saat redirect ke login.
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          title: newTitle,
          contentJson,
          plainText,
          cardColor: newColor,
          editingId: editingNote?.id ?? null,
          ownerId: userId,
          savedAt: Date.now(),
        }),
      );

      setLoginWarning(userId ? 'session-expired' : 'guest');
      return;
    }

    const uid = user.id;
    if (userId !== uid) setUserId(uid);

    const now = new Date().toISOString();
    const finalTitle = newTitle.trim() || 'Catatan Tanpa Judul';

    if (editingNote) {
      const { error } = await supabase
        .from('private_notes')
        .update({
          title: finalTitle,
          content_json: contentJson,
          plain_text: plainText,
          card_color: newColor,
          updated_at: now,
        })
        .eq('id', editingNote.id)
        .eq('user_id', uid);

      if (error) {
        console.error('Gagal memperbarui catatan:', error);
        setSaveError(getNoteSaveErrorMessage(error));
        return;
      }

      const nextNotes = notes.map((note) =>
        note.id === editingNote.id
          ? {
              ...note,
              title: finalTitle,
              content_json: contentJson,
              plain_text: plainText,
              card_color: newColor,
              updated_at: now,
            }
          : note
      );

      setNotes(nextNotes);
      syncLocalBackup(uid, nextNotes);
    } else {
      const created: Note = {
        id: crypto.randomUUID(),
        user_id: uid,
        title: finalTitle,
        content_json: contentJson,
        plain_text: plainText,
        card_color: newColor,
        created_at: now,
        updated_at: now,
      };

      const { error } = await supabase.from('private_notes').insert([created]);

      if (error) {
        console.error('Gagal menyimpan catatan:', error);
        setSaveError(getNoteSaveErrorMessage(error));
        return;
      }

      const nextNotes = [created, ...notes];
      setNotes(nextNotes);
      syncLocalBackup(uid, nextNotes);
    }

    localStorage.removeItem(DRAFT_KEY);
    setDraftContent(undefined);
    setIsEditorOpen(false);
    setEditingNote(null);
  };

  const handleDeleteNote = async (
    e: React.MouseEvent,
    id: string
  ) => {
    e.stopPropagation();
    if (!userId) return;

    const supabase = createClient();
    const nextNotes = notes.filter((note) => note.id !== id);
    setNotes(nextNotes);
    syncLocalBackup(userId, nextNotes);

    await supabase
      .from('private_notes')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
  };

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#2A1D18] font-sans pb-12">
      <Navbar />

      <LoginWarningModal
        open={loginWarning !== null}
        variant={loginWarning ?? 'guest'}
        onClose={() => setLoginWarning(null)}
        onLogin={() =>
          router.push(
            `/login?callbackUrl=${encodeURIComponent('/cerita')}&reason=${
              loginWarning === 'session-expired' ? 'sesi-berakhir' : 'catatan'
            }`,
          )
        }
        onRegister={() =>
          router.push(
            `/register?callbackUrl=${encodeURIComponent('/cerita')}&reason=catatan`,
          )
        }
      />

      {isEditorOpen ? (
        <main className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-10">
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={closeEditor}
              className="text-sm text-[#5C4D46] hover:text-[#B65E2B] transition-colors cursor-pointer"
            >
              ← Kembali ke Catatan
            </button>
          </div>

          <h1 className="font-serif text-3xl md:text-4xl mb-8 text-[#2A1D18]">
            {editingNote ? 'Edit Catatan' : 'Buat Catatan Baru'}
          </h1>

          <div className="mb-6">
            <label className="block text-sm mb-2 text-[#5C4D46]">
              Judul Catatan
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tuliskan judul catatanmu disini..."
              className="w-full rounded-xl border border-[#DDD3C6] bg-white px-4 py-3 text-sm text-[#2A1D18] outline-none focus:border-[#B65E2B]"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm mb-3 text-[#5C4D46]">
              Warna Background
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
                  className={`h-9 w-9 rounded-full transition-all cursor-pointer ${
                    newColor === item.value
                      ? 'ring-2 ring-offset-2 ring-[#2A1D18] scale-110'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: item.color }}
                />
              ))}
            </div>
          </div>

          <div className="mb-8">
            <label className="block text-sm mb-3 text-[#5C4D46]">
              Isi Catatan
            </label>
            <NoteEditor
              key={editingNote?.id ?? (draftContent ? 'draft' : 'new')}
              initialContent={draftContent ?? editingNote?.content_json}
              backgroundClass={NOTE_COLOR_STYLES[newColor]}
              onSave={handleSaveNote}
            />

            {saveError && (
              <p role="alert" className="mt-3 text-sm text-[#9E3223]">
                {saveError}
              </p>
            )}
          </div>
        </main>
      ) : (
        <main className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-5">
          {/* HERO SECTION */}
          <section
            className="relative w-full h-[284px] overflow-hidden rounded-xl shadow-lg bg-cover bg-center"
            style={{ backgroundImage: "url('/cerita.jpg')" }}
          >
            <div className="absolute inset-0 bg-black/25" />
            <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-4">
              <h1 className="font-serif text-[28px] md:text-4xl text-white mb-3">
                <span className="bg-black/15 px-2 py-1 text-[#D36A32]">
                  Hai
                </span>{' '}
                {userName}!
              </h1>

              <p className="max-w-md text-[9px] md:text-sm text-white leading-relaxed mb-4">
                Mari mulai tulis kisahmu disini. Temukan ketenangan dengan
                menuliskan pikiran.
              </p>

              <button
                onClick={openNewNote}
                className="inline-flex items-center gap-2 rounded-full bg-[#281B15] hover:bg-[#493027] text-white px-4 py-2 text-[9px] md:text-xs font-medium transition-all cursor-pointer"
              >
                <Plus size={13} />
                BUAT CATATAN
              </button>
            </div>
          </section>

          {/* HEADING & SEARCH */}
          <section className="mt-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl md:text-3xl text-[#2A1D18]">
                Catatan <span className="text-[#C75A23]">Anda</span>
              </h2>

              {notes.length > 0 && (
                <button
                  onClick={() => {
                    setIsSearchOpen(!isSearchOpen);
                    setSearchTerm('');
                  }}
                  className="text-[#C75A23] hover:text-[#9E4E21] transition-colors cursor-pointer"
                  aria-label="Cari catatan"
                >
                  <Search size={23} />
                </button>
              )}
            </div>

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
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari catatan..."
                    className="mt-4 w-full rounded-lg border border-[#D8CABB] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2A1D18] outline-none focus:border-[#C75A23]"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* GRID KARTU CATATAN / STATE KOSONG */}
          <section className="mt-6">
            {isLoadingNotes ? (
              <div className="grid grid-cols-1 min-[520px]:grid-cols-3 gap-3 md:gap-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-[251px] rounded-xl bg-[#E8DEC9] animate-pulse"
                  />
                ))}
              </div>
            ) : notes.length === 0 ? (
              <div className="rounded-2xl border border-[#DDD3C6] bg-[#FAF7F2] py-16 px-6 text-center">
                <p className="font-serif text-2xl text-[#2A1D18]">
                  Belum ada catatan yang dibuat
                </p>
                <p className="text-sm text-[#6E5D55] mt-2 max-w-md mx-auto">
                  Ruang ini masih kosong dan hanya bisa dibaca olehmu. Mulai
                  tuliskan perasaan atau ceritamu hari ini.
                </p>
                <button
                  type="button"
                  onClick={openNewNote}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#BC5224] hover:bg-[#A3451C] text-white px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  Tulis Catatan Pertamamu
                </button>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="py-12 text-center text-[#6E5D55]">
                <p className="font-serif text-xl">
                  Catatan tidak ditemukan.
                </p>
                <p className="text-sm mt-2">
                  Coba gunakan kata kunci lainnya.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 min-[520px]:grid-cols-3 gap-3 md:gap-4">
                {filteredNotes.map((note, idx) => (
                  <motion.article
                    key={note.id}
                    onClick={() => openEditNote(note)}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
                    className={`${
                      NOTE_COLOR_STYLES[note.card_color]
                    } group relative min-h-[251px] rounded-xl p-[10px] shadow-lg cursor-pointer transition-shadow hover:shadow-xl`}
                  >
                    <button
                      type="button"
                      onClick={(e) => handleDeleteNote(e, note.id)}
                      aria-label="Hapus catatan"
                      className="absolute right-3 top-3 z-10 rounded-full bg-black/20 p-1.5 text-white opacity-0 transition-opacity hover:bg-black/40 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>

                    <div className="h-[124px] w-[95%] max-w-md mx-auto bg-white p-2 overflow-hidden mt-2.5 mb-3">
                      <div className="flex justify-center gap-1.5 mb-2">
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className={`w-2 h-2 rounded-full ${
                              NOTE_COLOR_STYLES[note.card_color]
                            }`}
                          />
                        ))}
                      </div>
                      <p className="font-mono text-[8px] leading-[1.3] text-[#39302A] text-justify whitespace-pre-wrap line-clamp-10">
                        {note.plain_text}
                      </p>
                    </div>

                    <h3 className="font-serif text-base text-[#2A1D18] leading-tight">
                      {note.title}
                    </h3>
                    <p className="text-[7px] text-[#3A302A] mt-1">
                      {new Date(note.created_at).toLocaleDateString('id-ID')}
                    </p>
                  </motion.article>
                ))}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
