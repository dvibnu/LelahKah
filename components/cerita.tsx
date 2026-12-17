'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Plus, Search, ShieldAlert, Trash2, X, Lock, Pin } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from './navbar';
import NoteEditor from './notes/note-editor';
import RiskAlert from './notes/risk-alert';
import CrisisResourcesModal from './crisis-resources';
import type { JSONContent } from '@tiptap/react';
import { createClient } from '@/lib/supabase/client';
import {
  assessRisk,
  isElevatedRisk,
  RISK_LEVEL_LABEL,
  RISK_LEVEL_ORDER,
  type RiskAssessment,
  type RiskLevel,
} from '@/lib/safety/risk';
import {
  CRITICAL_RISK_MODAL_MESSAGE,
  CRISIS_RESOURCES,
  HIGH_RISK_MODAL_MESSAGE,
} from '@/lib/safety/resources';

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
  risk_level?: RiskLevel;
  risk_score?: number;
  risk_categories?: string[];
  risk_rules_version?: string | null;
  risk_checked_at?: string | null;
  risk_acknowledged_at?: string | null;
  pinned_at?: string | null;
  last_ai_insight?: string | null;
  last_ai_insight_at?: string | null;
}

interface CachedInsightEntry {
  insight: string;
  riskLevel: RiskLevel | null;
  updatedAt: string;
}

function readInsightCache(
  uid: string | null
): Record<string, CachedInsightEntry> {
  if (!uid || typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`lelahkah_note_insights_${uid}`);
    return raw ? (JSON.parse(raw) as Record<string, CachedInsightEntry>) : {};
  } catch {
    return {};
  }
}

function writeInsightCache(
  uid: string | null,
  noteId: string,
  insight: string,
  riskLevel: RiskLevel | null
) {
  if (!uid || typeof window === 'undefined') return;
  try {
    const current = readInsightCache(uid);
    current[noteId] = {
      insight,
      riskLevel,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(
      `lelahkah_note_insights_${uid}`,
      JSON.stringify(current)
    );
  } catch {
    // Abaikan jika localStorage penuh/dibatasi
  }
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

const GUEST_NOTES_KEY = 'lelahkah_notes_guest';
const GUEST_EDITOR_DRAFT_KEY = 'lelahkah_editor_draft_guest';
const EDITOR_ACTIVE_KEY = 'lelahkah_editor_active';
const MAX_PINNED_NOTES = 3;

interface GuestEditorDraft {
  title: string;
  color: CardColor;
  json: JSONContent | null;
  text: string;
  editingNoteId: string | null;
  updatedAt: string;
}

// Draf editor tamu disimpan di localStorage agar tidak hilang saat pengguna
// diarahkan ke halaman daftar/masuk lalu kembali ke halaman catatan.
const readGuestEditorDraft = (): GuestEditorDraft | null => {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(GUEST_EDITOR_DRAFT_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<GuestEditorDraft> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const title = typeof parsed.title === 'string' ? parsed.title : '';
    const text = typeof parsed.text === 'string' ? parsed.text : '';
    if (!title.trim() && !text.trim()) return null;

    const color: CardColor =
      parsed.color === 'sage' || parsed.color === 'wine'
        ? parsed.color
        : 'orange';

    return {
      title,
      color,
      json:
        parsed.json && typeof parsed.json === 'object'
          ? (parsed.json as JSONContent)
          : null,
      text,
      editingNoteId:
        typeof parsed.editingNoteId === 'string'
          ? parsed.editingNoteId
          : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
};

const writeGuestEditorDraft = (draft: GuestEditorDraft) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_EDITOR_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Abaikan jika localStorage penuh/dibatasi
  }
};

const clearGuestEditorDraft = () => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GUEST_EDITOR_DRAFT_KEY);
  } catch {
    // Abaikan jika localStorage dibatasi
  }
};

const markEditorActive = () => {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(EDITOR_ACTIVE_KEY, '1');
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
};

const clearEditorActive = () => {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(EDITOR_ACTIVE_KEY);
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
};

const isEditorActive = () => {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(EDITOR_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
};

const toNoteTimestamp = (value?: string | null) => {
  if (!value) return 0;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
};

const resolveDisplayName = (user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
}) => {
  const name =
    (user.user_metadata?.username as string) ||
    (user.user_metadata?.full_name as string) ||
    user.email?.split('@')[0];
  return name?.trim() || 'Teman';
};

// Cek sesi aktif langsung ke Supabase agar UI tidak menampilkan popup login
// ketika pengguna sebenarnya sudah berhasil masuk/daftar.
const getActiveAuthUser = async () => {
  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) return data.user;

    const { data: sessionData } = await supabase.auth.getSession();
    return sessionData.session?.user ?? null;
  } catch {
    return null;
  }
};

// Catatan tersemat selalu di atas; yang terakhir disematkan menempati
// urutan pertama (paling atas kiri). Sisanya diurutkan dari yang terbaru.
const sortNotes = (items: Note[]) =>
  [...items].sort((a, b) => {
    const pinnedDiff = toNoteTimestamp(b.pinned_at) - toNoteTimestamp(a.pinned_at);
    if (pinnedDiff !== 0) return pinnedDiff;

    const createdDiff =
      toNoteTimestamp(b.created_at) - toNoteTimestamp(a.created_at);
    if (createdDiff !== 0) return createdDiff;

    return a.id.localeCompare(b.id);
  });

export default function Cerita() {
  const router = useRouter();

  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('Teman');
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState<boolean>(true);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorInitialContent, setEditorInitialContent] = useState<
    JSONContent | undefined
  >(undefined);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [newColor, setNewColor] = useState<CardColor>('orange');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pinningNoteId, setPinningNoteId] = useState<string | null>(null);
  const [noteActionError, setNoteActionError] = useState<string | null>(null);

  const [draftRisk, setDraftRisk] = useState<RiskAssessment | null>(null);
  const [riskDismissed, setRiskDismissed] = useState(false);
  const [riskModalLevel, setRiskModalLevel] = useState<
    'high' | 'critical' | null
  >(null);
  const [insightRisk, setInsightRisk] = useState<RiskLevel | null>(null);

  // Draft terbaru dari editor + id catatan yang sudah tersimpan.
  // Disimpan di ref agar tombol "Kembali" bisa menyimpan otomatis.
  const draftRef = useRef<{ json: JSONContent; text: string } | null>(null);
  const savedNoteIdRef = useRef<string | null>(null);
  const riskTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRiskRef = useRef<RiskAssessment | null>(null);
  const titleRef = useRef('');

  const [editorInsight, setEditorInsight] = useState<string | null>(null);
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  const [editorInsightError, setEditorInsightError] = useState<string | null>(
    null
  );
  const [showAuthModal, setShowAuthModal] = useState(false);

  useEffect(() => {
    if (!showAuthModal) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAuthModal(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showAuthModal]);

  // Sinkronkan status login dan tutup popup login begitu sesi aktif.
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        setUserName(resolveDisplayName(session.user));
        setShowAuthModal(false);
      } else {
        setUserId(null);
        setUserName('Teman');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const readGuestNotes = (): Note[] => {
    try {
      const saved = localStorage.getItem(GUEST_NOTES_KEY);
      return saved ? (JSON.parse(saved) as Note[]) : [];
    } catch {
      return [];
    }
  };

  const writeGuestNotes = (updatedNotes: Note[]) => {
    localStorage.setItem(GUEST_NOTES_KEY, JSON.stringify(updatedNotes));
  };

  const syncLocalBackup = (uid: string, updatedNotes: Note[]) => {
    localStorage.setItem(`lelahkah_notes_${uid}`, JSON.stringify(updatedNotes));
  };

  // Simpan draf editor tamu ke localStorage agar bertahan saat pindah
  // halaman ke proses daftar/masuk lalu kembali ke editor.
  const persistGuestDraft = (
    overrides?: Partial<
      Pick<
        GuestEditorDraft,
        'title' | 'color' | 'json' | 'text' | 'editingNoteId'
      >
    >
  ) => {
    if (userId) return;

    const current = draftRef.current;
    const title = overrides?.title ?? titleRef.current;
    const color = overrides?.color ?? newColor;
    const json = overrides?.json ?? current?.json ?? null;
    const text = overrides?.text ?? current?.text ?? '';

    if (!title.trim() && !text.trim()) {
      clearGuestEditorDraft();
      return;
    }

    writeGuestEditorDraft({
      title,
      color,
      json,
      text,
      editingNoteId: overrides?.editingNoteId ?? editingNote?.id ?? null,
      updatedAt: new Date().toISOString(),
    });
  };

  const restoreEditorDraft = (
    draft: GuestEditorDraft,
    matchedNote: Note | null,
    uid: string | null
  ) => {
    const initialRisk = assessRisk(`${draft.title}\n${draft.text}`);
    const draftJson: JSONContent =
      draft.json ??
      matchedNote?.content_json ?? {
        type: 'doc',
        content: [{ type: 'paragraph' }],
      };

    setSaveError(null);
    setEditorInsight(null);
    setEditorInsightError(null);
    setInsightRisk(null);
    setEditingNote(matchedNote);
    setNewTitle(draft.title);
    setNewColor(draft.color);
    setDraftRisk(initialRisk);
    draftRiskRef.current = initialRisk;
    setRiskDismissed(Boolean(matchedNote?.risk_acknowledged_at));
    setRiskModalLevel(null);
    titleRef.current = draft.title;
    savedNoteIdRef.current = matchedNote?.id ?? null;
    draftRef.current = { json: draftJson, text: draft.text };
    setEditorInitialContent(draft.json ?? undefined);

    if (matchedNote) {
      const cachedInsight = readInsightCache(uid)[matchedNote.id];
      const savedInsight =
        matchedNote.last_ai_insight ?? cachedInsight?.insight ?? null;
      if (savedInsight) {
        setEditorInsight(savedInsight);
        setInsightRisk(
          matchedNote.risk_level ?? cachedInsight?.riskLevel ?? initialRisk.level
        );
      }
    }

    markEditorActive();
    setIsEditorOpen(true);
  };

  // Ambil data user login atau catatan lokal jika belum login
  useEffect(() => {
    const supabase = createClient();

    const initCerita = async () => {
      const params =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : null;
      const wantsNewNote = params?.get('new') === '1';
      const wantsRestoreDraft = params?.get('restoreDraft') === '1';
      // Hanya pulihkan draf saat kembali dari login/register atau reload
      // ketika editor memang sedang aktif, agar tidak menimpa catatan baru
      // yang dibuat dari halaman lain (mis. modal di home).
      const shouldRestoreDraft =
        !wantsNewNote && (wantsRestoreDraft || isEditorActive());

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        // Jika belum login, muat catatan tamu dari localStorage
        if (!user) {
          setUserId(null);
          const guestNotes = readGuestNotes();
          setNotes(guestNotes);

          const draft = shouldRestoreDraft ? readGuestEditorDraft() : null;
          if (draft) {
            const matchedNote = draft.editingNoteId
              ? (guestNotes.find((note) => note.id === draft.editingNoteId) ??
                null)
              : null;
            restoreEditorDraft(draft, matchedNote, null);
          } else {
            clearGuestEditorDraft();
            clearEditorActive();
          }
          return;
        }

        setUserId(user.id);
        setUserName(resolveDisplayName(user));
        setShowAuthModal(false);

        const guestDraft = shouldRestoreDraft
          ? readGuestEditorDraft()
          : null;
        if (!guestDraft) {
          clearGuestEditorDraft();
          clearEditorActive();
        }

        // Jika tamu sempat membuat catatan di localStorage lalu login,
        // pindahkan lewat API agar metadata risiko ikut dihitung server.
        const guestNotes = readGuestNotes();
        const migratedGuestNoteIds = new Map<string, string>();

        if (guestNotes.length > 0) {
          const remaining: Note[] = [];

          for (const guestNote of guestNotes) {
            const isDraftNote = guestDraft?.editingNoteId === guestNote.id;
            const response = await fetch('/api/notes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title: isDraftNote ? guestDraft.title : guestNote.title,
                plain_text: isDraftNote ? guestDraft.text : guestNote.plain_text,
                content_json: isDraftNote
                  ? (guestDraft.json ?? guestNote.content_json)
                  : guestNote.content_json,
                card_color: isDraftNote
                  ? guestDraft.color
                  : guestNote.card_color,
                pinned_at: guestNote.pinned_at ?? null,
              }),
            });

            // Yang gagal tetap disimpan lokal agar tidak hilang/duplikat.
            if (!response.ok) {
              remaining.push(guestNote);
            } else {
              const result = (await response.json().catch(() => null)) as
                | { note?: Note }
                | null;
              if (result?.note?.id) {
                migratedGuestNoteIds.set(guestNote.id, result.note.id);
              }
            }
          }

          if (remaining.length > 0) {
            writeGuestNotes(remaining);
          } else {
            localStorage.removeItem(GUEST_NOTES_KEY);
          }
        }

        // Ambil catatan milik user ini dari tabel 'private_notes' di Supabase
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

          const saved = localStorage.getItem(`lelahkah_notes_${user.id}`);
          loadedNotes = saved ? (JSON.parse(saved) as Note[]) : [];
        }

        setNotes(loadedNotes);

        // Kembalikan draf yang ditulis saat belum login (mis. setelah daftar
        // akun) agar editor terbuka lagi dengan isi catatan yang sama.
        if (guestDraft) {
          let matchedNote: Note | null = null;
          if (guestDraft.editingNoteId) {
            const targetId =
              migratedGuestNoteIds.get(guestDraft.editingNoteId) ??
              guestDraft.editingNoteId;
            matchedNote =
              loadedNotes.find((note) => note.id === targetId) ?? null;
          }
          restoreEditorDraft(guestDraft, matchedNote, user.id);
        }
      } catch {
        setNotes(readGuestNotes());
      } finally {
        setIsLoadingNotes(false);

        if (typeof window !== 'undefined' && wantsNewNote) {
          setSaveError(null);
          resetEditorPanel();
          setEditingNote(null);
          setEditorInitialContent(undefined);
          setNewTitle('');
          setNewColor('orange');
          setDraftRisk(null);
          draftRiskRef.current = null;
          setRiskDismissed(false);
          setRiskModalLevel(null);
          titleRef.current = '';
          savedNoteIdRef.current = null;
          draftRef.current = null;
          clearGuestEditorDraft();
          markEditorActive();
          setIsEditorOpen(true);
          window.history.replaceState(null, '', '/cerita');
        } else if (typeof window !== 'undefined' && wantsRestoreDraft) {
          window.history.replaceState(null, '', '/cerita');
        }
      }
    };

    initCerita();
  }, [router]);

  // Bersihkan timer debounce saat komponen dilepas
  useEffect(() => {
    return () => {
      if (riskTimerRef.current) clearTimeout(riskTimerRef.current);
    };
  }, []);

  const resetEditorPanel = () => {
    setEditorInsight(null);
    setEditorInsightError(null);
    setInsightRisk(null);
  };

  const scheduleRiskCheck = (plainText: string, title: string) => {
    if (riskTimerRef.current) clearTimeout(riskTimerRef.current);

    riskTimerRef.current = setTimeout(() => {
      const next = assessRisk(`${title}\n${plainText}`);
      const previousLevel = draftRiskRef.current?.level ?? 'none';

      draftRiskRef.current = next;
      setDraftRisk(next);

      // Jika risiko meningkat setelah banner ditutup, tampilkan lagi.
      if (RISK_LEVEL_ORDER[next.level] > RISK_LEVEL_ORDER[previousLevel]) {
        setRiskDismissed(false);
      }

      // Popup penenang muncul sekali saat risiko naik ke high/critical.
      const wasElevated =
        previousLevel === 'high' || previousLevel === 'critical';
      if (!wasElevated && (next.level === 'high' || next.level === 'critical')) {
        setRiskModalLevel(next.level);
      }
    }, 500);
  };

  const openNewNote = () => {
    if (isLoadingNotes) return;

    setSaveError(null);
    resetEditorPanel();
    setEditingNote(null);
    setEditorInitialContent(undefined);
    setNewTitle('');
    setNewColor('orange');
    setDraftRisk(null);
    draftRiskRef.current = null;
    setRiskDismissed(false);
    setRiskModalLevel(null);
    titleRef.current = '';
    savedNoteIdRef.current = null;
    draftRef.current = null;
    clearGuestEditorDraft();
    markEditorActive();
    setIsEditorOpen(true);
  };

  const openEditNote = (note: Note) => {
    setSaveError(null);
    resetEditorPanel();
    setEditingNote(note);
    setEditorInitialContent(undefined);
    setNewTitle(note.title);
    setNewColor(note.card_color);
    clearGuestEditorDraft();
    const initialRisk = assessRisk(`${note.title}\n${note.plain_text}`);
    setDraftRisk(initialRisk);
    draftRiskRef.current = initialRisk;
    setRiskDismissed(Boolean(note.risk_acknowledged_at));

    const cachedInsight = readInsightCache(userId)[note.id];
    const savedInsight = note.last_ai_insight ?? cachedInsight?.insight ?? null;
    if (savedInsight) {
      setEditorInsight(savedInsight);
      setInsightRisk(
        note.risk_level ?? cachedInsight?.riskLevel ?? initialRisk.level
      );
    }
    // Catatan berisiko tinggi yang belum dilihat peringatannya: tampilkan popup.
    setRiskModalLevel(
      !note.risk_acknowledged_at &&
        (initialRisk.level === 'high' || initialRisk.level === 'critical')
        ? initialRisk.level
        : null
    );
    titleRef.current = note.title;
    savedNoteIdRef.current = note.id;
    draftRef.current = { json: note.content_json, text: note.plain_text };
    markEditorActive();
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    setSaveError(null);
    resetEditorPanel();
    setDraftRisk(null);
    draftRiskRef.current = null;
    setRiskDismissed(false);
    setRiskModalLevel(null);
    if (riskTimerRef.current) clearTimeout(riskTimerRef.current);
    setIsEditorOpen(false);
    setEditingNote(null);
    setEditorInitialContent(undefined);
    savedNoteIdRef.current = null;
    draftRef.current = null;
    clearGuestEditorDraft();
    clearEditorActive();
  };

  // Dipanggil setiap isi editor berubah (dari NoteEditor)
  const handleEditorChange = (
    contentJson: JSONContent,
    plainText: string
  ) => {
    draftRef.current = { json: contentJson, text: plainText };
    persistGuestDraft({ json: contentJson, text: plainText });
    scheduleRiskCheck(plainText, titleRef.current);
  };

  const filteredNotes = sortNotes(
    notes.filter((note) =>
      `${note.title} ${note.plain_text}`
        .toLowerCase()
        .includes(searchTerm.toLowerCase())
    )
  );

  const saveNote = async (
    contentJson: JSONContent,
    plainText: string
  ): Promise<boolean> => {
    if (!plainText.trim()) return false;

    setSaveError(null);
    setIsSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const now = new Date().toISOString();
      const finalTitle = newTitle.trim() || 'Catatan Tanpa Judul';
      const existingId = savedNoteIdRef.current;

      // JALUR 1: BELUM LOGIN -> SIMPAN DI LOCALSTORAGE BROWSER
      if (!user) {
        if (userId !== null) setUserId(null);

        const assessment = assessRisk(`${finalTitle}\n${plainText}`);
        const riskFields = {
          risk_level: assessment.level,
          risk_score: assessment.score,
          risk_categories: assessment.categories,
          risk_rules_version: assessment.rulesVersion,
          risk_checked_at: now,
          risk_acknowledged_at: null,
        };

        if (existingId) {
          const nextNotes = notes.map((note) =>
            note.id === existingId
              ? {
                  ...note,
                  title: finalTitle,
                  content_json: contentJson,
                  plain_text: plainText,
                  card_color: newColor,
                  updated_at: now,
                  ...riskFields,
                }
              : note
          );
          setNotes(nextNotes);
          writeGuestNotes(nextNotes);
        } else {
          const created: Note = {
            id: crypto.randomUUID(),
            user_id: 'guest',
            title: finalTitle,
            content_json: contentJson,
            plain_text: plainText,
            card_color: newColor,
            created_at: now,
            updated_at: now,
            ...riskFields,
          };
          const nextNotes = [created, ...notes];
          setNotes(nextNotes);
          writeGuestNotes(nextNotes);
          savedNoteIdRef.current = created.id;
        }

        clearGuestEditorDraft();
        return true;
      }

      // JALUR 2: SUDAH LOGIN -> SIMPAN LEWAT API (risiko dihitung server)
      const uid = user.id;
      if (userId !== uid) setUserId(uid);

      const payload = {
        title: finalTitle,
        content_json: contentJson,
        plain_text: plainText,
        card_color: newColor,
      };

      const send = (method: 'POST' | 'PATCH', body: object) =>
        fetch('/api/notes', {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

      let response = existingId
        ? await send('PATCH', { ...payload, id: existingId })
        : await send('POST', payload);

      // Catatan tamu yang belum ada di database (baru login) -> buat baru.
      if (response.status === 404 && existingId) {
        response = await send('POST', payload);
      }

      const result = (await response.json().catch(() => null)) as
        | { note?: Note; error?: string }
        | null;

      if (!response.ok || !result?.note) {
        setSaveError(
          result?.error ?? 'Catatan gagal disimpan. Silakan coba lagi.'
        );
        return false;
      }

      const savedNote = result.note;
      savedNoteIdRef.current = savedNote.id;

      const nextNotes = existingId
        ? notes.map((note) => (note.id === existingId ? savedNote : note))
        : [savedNote, ...notes];

      setNotes(nextNotes);
      syncLocalBackup(uid, nextNotes);
      clearGuestEditorDraft();

      return true;
    } catch (error) {
      console.error(
        'Gagal menyimpan catatan:',
        error instanceof Error ? error.message : 'unknown'
      );
      setSaveError('Terjadi kesalahan saat menyimpan catatan.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Simpan otomatis lalu kembali ke daftar catatan
  const handleBackToNotes = async () => {
    const draft = draftRef.current;

    if (draft && draft.text.trim()) {
      const saved = await saveNote(draft.json, draft.text);
      if (!saved) return;
    }

    closeEditor();
  };

  // Minta insight AI untuk catatan yang sedang diedit
  const handleGenerateInsight = async () => {
    let activeUserId = userId;

    if (!activeUserId) {
      const sessionUser = await getActiveAuthUser();

      if (!sessionUser) {
        setEditorInsightError(null);
        setShowAuthModal(true);
        return;
      }

      activeUserId = sessionUser.id;
      setUserId(activeUserId);
      setUserName(resolveDisplayName(sessionUser));
    }

    setShowAuthModal(false);

    const draft = draftRef.current;

    if (!draft || !draft.text.trim()) {
      setEditorInsightError(
        'Tulis isi catatan terlebih dahulu sebelum meminta insight.'
      );
      return;
    }

    setEditorInsightError(null);
    setIsGeneratingInsight(true);

    try {
      // Pastikan catatan sudah tersimpan agar API bisa membacanya
      const saved = await saveNote(draft.json, draft.text);
      const noteId = savedNoteIdRef.current;

      if (!saved || !noteId) {
        setEditorInsightError(
          'Catatan gagal disimpan sehingga insight belum bisa dibuat.'
        );
        return;
      }

      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ noteId }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Gagal menghasilkan insight.');
      }

      const nextRiskLevel = (result.risk?.level as RiskLevel | undefined) ?? null;
      const insightTimestamp = new Date().toISOString();

      setEditorInsight(result.insight);
      setInsightRisk(nextRiskLevel);
      writeInsightCache(activeUserId, noteId, result.insight, nextRiskLevel);
      setNotes((prev) =>
        prev.map((item) =>
          item.id === noteId
            ? {
                ...item,
                last_ai_insight: result.insight,
                last_ai_insight_at: insightTimestamp,
              }
            : item
        )
      );
    } catch (error) {
      setEditorInsightError(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menghubungi AI.'
      );
    } finally {
      setIsGeneratingInsight(false);
    }
  };

  // Tandai peringatan risiko sudah dilihat agar tidak muncul lagi.
  const handleDismissRisk = () => {
    setRiskDismissed(true);

    const noteId = savedNoteIdRef.current;
    if (!noteId) return;

    const now = new Date().toISOString();
    const nextNotes = notes.map((note) =>
      note.id === noteId ? { ...note, risk_acknowledged_at: now } : note
    );
    setNotes(nextNotes);

    if (!userId) {
      writeGuestNotes(nextNotes);
      return;
    }

    fetch('/api/notes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: noteId, acknowledgeRisk: true }),
    }).catch(() => {
      // Pengakuan bersifat opsional; tidak perlu mengganggu pengguna.
    });
  };

  // Menutup popup penenang = pengguna sudah melihat peringatan risiko.
  const handleRiskModalClose = () => {
    setRiskModalLevel(null);
    handleDismissRisk();
  };

  const handleTogglePin = async (e: React.MouseEvent, note: Note) => {
    e.stopPropagation();
    if (pinningNoteId) return;

    setNoteActionError(null);
    const isPinned = Boolean(note.pinned_at);

    if (
      !isPinned &&
      notes.filter((item) => Boolean(item.pinned_at)).length >=
        MAX_PINNED_NOTES
    ) {
      setNoteActionError(
        `Maksimal ${MAX_PINNED_NOTES} catatan dapat disematkan. Lepas sematan salah satu catatan terlebih dahulu.`
      );
      return;
    }

    const nextPinnedAt = isPinned ? null : new Date().toISOString();
    const optimisticNotes = notes.map((item) =>
      item.id === note.id ? { ...item, pinned_at: nextPinnedAt } : item
    );

    setPinningNoteId(note.id);
    setNotes(optimisticNotes);

    if (!userId) {
      try {
        writeGuestNotes(optimisticNotes);
      } catch {
        setNotes(notes);
        setNoteActionError('Gagal menyimpan sematan di perangkat ini.');
      } finally {
        setPinningNoteId(null);
      }
      return;
    }

    try {
      const response = await fetch('/api/notes', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: note.id, pinned: !isPinned }),
      });
      const result = (await response.json().catch(() => null)) as
        | { note?: Note; error?: string }
        | null;

      if (!response.ok || !result?.note) {
        throw new Error(
          result?.error ?? 'Gagal memperbarui sematan catatan.'
        );
      }

      const savedNote = result.note;
      const nextNotes = optimisticNotes.map((item) =>
        item.id === note.id ? savedNote : item
      );
      setNotes(nextNotes);
      syncLocalBackup(userId, nextNotes);
    } catch (error) {
      setNotes((prev) =>
        prev.map((item) =>
          item.id === note.id
            ? { ...item, pinned_at: note.pinned_at ?? null }
            : item
        )
      );
      setNoteActionError(
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui sematan catatan.'
      );
    } finally {
      setPinningNoteId(null);
    }
  };

  const handleDeleteNote = async (
    e: React.MouseEvent,
    id: string
  ) => {
    e.stopPropagation();
    setNoteActionError(null);

    const nextNotes = notes.filter((note) => note.id !== id);
    setNotes(nextNotes);

    if (!userId) {
      writeGuestNotes(nextNotes);
      return;
    }

    const supabase = createClient();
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

      {isEditorOpen ? (
        <main className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-10">
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={handleBackToNotes}
              disabled={isSaving || isGeneratingInsight}
              aria-label="Kembali ke Catatan"
              title="Kembali"
              className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#2C241E] hover:bg-[#E7DEC8]/80 hover:text-[#B64918] active:bg-[#DED1B6] active:scale-95 transition-all duration-200 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>

          <h1 className="font-serif text-3xl md:text-4xl mb-8 text-[#2A1D18]">
            {editingNote ? 'Edit Catatan' : 'Buat Catatan Baru'}
          </h1>

          {draftRisk && draftRisk.level !== 'none' && !riskDismissed && (
            <div className="mb-6">
              <RiskAlert level={draftRisk.level} onDismiss={handleDismissRisk} />
            </div>
          )}

          <div className="mb-6">
            <label className="block text-sm mb-2 text-[#5C4D46]">
              Judul Catatan
            </label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                titleRef.current = e.target.value;
                persistGuestDraft({ title: e.target.value });
                scheduleRiskCheck(draftRef.current?.text ?? '', e.target.value);
              }}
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
                  onClick={() => {
                    setNewColor(item.value);
                    persistGuestDraft({ color: item.value });
                  }}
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
              key={editingNote?.id ?? 'new'}
              initialContent={
                editorInitialContent ?? editingNote?.content_json
              }
              backgroundClass={NOTE_COLOR_STYLES[newColor]}
              onChange={handleEditorChange}
              actions={
                <div className="space-y-3">
                  {editorInsightError && (
                    <p role="alert" className="text-sm text-[#9E3223]">
                      {editorInsightError}
                    </p>
                  )}

                  {editorInsight && (
                    <div className="rounded-xl border border-[#DDD3C6] bg-white p-4 text-sm text-[#2A1D18]">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <h4 className="font-semibold">Insight dari LelahKah</h4>
                        {insightRisk && insightRisk !== 'none' && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              isElevatedRisk(insightRisk)
                                ? 'bg-[#FEE2E2] text-[#991B1B]'
                                : 'bg-[#FFFBEB] text-[#92400E]'
                            }`}
                          >
                            Risiko {RISK_LEVEL_LABEL[insightRisk]}
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap">{editorInsight}</p>
                      {isElevatedRisk(insightRisk) && (
                        <p className="mt-3 text-xs leading-relaxed">
                          Butuh dukungan segera? Hubungi{' '}
                          <a
                            href={CRISIS_RESOURCES[0].phoneHref}
                            className="font-medium underline"
                          >
                            {CRISIS_RESOURCES[0].phoneLabel}
                          </a>{' '}
                          atau{' '}
                          <a
                            href={CRISIS_RESOURCES[1].phoneHref}
                            className="font-medium underline"
                          >
                            {CRISIS_RESOURCES[1].name}
                          </a>
                          .
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleGenerateInsight}
                      disabled={isGeneratingInsight || isSaving}
                      className="rounded-full bg-[#2A1D18] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#493027] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {isGeneratingInsight
                        ? 'Menganalisis...'
                        : '✨ Analisis dengan AI'}
                    </button>
                  </div>
                </div>
              }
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
                <span className="bg-black/15 px-2 py-1 text-[#ff6411]">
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

            {noteActionError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-[#E8C4B4] bg-[#FFF6F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#9E3223]"
              >
                {noteActionError}
              </p>
            )}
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
                {filteredNotes.map((note, idx) => {
                  const isPinned = Boolean(note.pinned_at);

                  return (
                    <motion.article
                      key={note.id}
                      layout="position"
                      onClick={() => openEditNote(note)}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: idx * 0.05 }}
                      className={`${
                        NOTE_COLOR_STYLES[note.card_color]
                      } group relative min-h-[251px] rounded-xl p-[10px] shadow-lg cursor-pointer transition-shadow hover:shadow-xl`}
                    >
                      <div className="h-[124px] w-[95%] max-w-md mx-auto bg-white p-2 overflow-hidden mt-2.5 mb-2">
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

                      <h3
                        className={`ml-1 font-serif text-base leading-tight ${
                          note.card_color === 'sage' || note.card_color === 'wine'
                            ? 'text-white/80'
                            : 'text-[#2A1D18]'
                        }`}
                      >
                        {note.title}
                      </h3>
                      <div className="ml-1 mt-1 flex items-center justify-between gap-2">
                        <p
                          className={`text-[7px] ${
                            note.card_color === 'sage' || note.card_color === 'wine'
                              ? 'text-white/75'
                              : 'text-[#2A1D18]'
                          }`}
                        >
                          {new Date(note.created_at).toLocaleDateString('id-ID')}
                        </p>
                        {isElevatedRisk(note.risk_level) && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[8px] font-medium text-white">
                            <ShieldAlert size={10} aria-hidden="true" />
                            Perlu perhatian
                          </span>
                        )}
                      </div>                      

                      <div className="flex shrink-0 items-center justify-end gap-1 mr-1">
                        <button
                          type="button"
                          onClick={(e) => handleTogglePin(e, note)}
                          disabled={pinningNoteId !== null}
                          aria-label={
                            isPinned
                              ? 'Lepas sematan catatan'
                              : 'Sematkan catatan ke atas'
                          }
                          aria-pressed={isPinned}
                          title={
                            isPinned
                              ? 'Lepas sematan'
                              : 'Sematkan ke paling atas'
                          }
                          className={`inline-flex h-8 w-8 max-[519px]:h-9 max-[519px]:w-9 items-center justify-center rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                            isPinned
                              ? 'bg-white text-[#2A1D18] hover:bg-[#F4EBDD]'
                              : 'bg-black/15 text-white hover:bg-black/30'
                          }`}
                        >
                          <Pin
                            size={18}
                            className="max-[519px]:!h-4 max-[519px]:!w-5"
                            fill={isPinned ? 'currentColor' : 'none'}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteNote(e, note.id)}
                          disabled={pinningNoteId !== null}
                          aria-label="Hapus catatan"
                          title="Hapus catatan"
                          className="inline-flex h-8 w-8 max-[519px]:h-9 max-[519px]:w-9 items-center justify-center rounded-full bg-black/15 text-white transition-colors hover:bg-[#9E3223] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 cursor-pointer"
                        >
                          <Trash2
                            size={18}
                            className="max-[519px]:!h-4 max-[519px]:!w-5"
                          />
                        </button>
                      </div>

                    </motion.article>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      {/* Popup penenang untuk risiko tinggi/kritis */}
      <CrisisResourcesModal
        open={riskModalLevel !== null}
        onClose={handleRiskModalClose}
        level={riskModalLevel ?? 'high'}
        message={
          riskModalLevel === 'critical'
            ? CRITICAL_RISK_MODAL_MESSAGE
            : HIGH_RISK_MODAL_MESSAGE
        }
      />

      {/* Popup ajakan login saat user belum login mengklik Analisis dengan AI */}
      {showAuthModal && !userId && (
        <div
          onClick={() => setShowAuthModal(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-prompt-title"
            aria-describedby="auth-prompt-description"
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border border-[#E5DEC9] bg-[#FAF7F2] px-7 py-9 shadow-2xl"
          >
            {/* Tombol Close */}
            <button
              type="button"
              onClick={() => setShowAuthModal(false)}
              aria-label="Tutup popup login"
              className="absolute right-5 top-5 rounded-full p-1.5 text-[#5C4D46] transition-colors hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Konten Modal */}
            <div className="flex flex-col items-center text-center">

              {/* Ikon Lock */}
              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#F2E4D8]">
                <Lock className="h-7 w-7 text-[#B64918]" strokeWidth={1.8} />
              </div>

              {/* Judul */}
              <h3
                id="auth-prompt-title"
                className="font-serif text-2xl text-[#2A1D18]"
              >
                Masuk Terlebih Dahulu
              </h3>

              {/* Deskripsi */}
              <p
                id="auth-prompt-description"
                className="mt-3 max-w-sm text-sm leading-relaxed text-[#5C4D46]"
              >
                Untuk menggunakan fitur Analisis dengan AI, silakan login terlebih
                dahulu atau daftar jika belum memiliki akun. Draf catatanmu tetap
                tersimpan dan akan kembali setelah kamu masuk atau daftar.
              </p>

              {/* Tombol */}
              <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row">
                <Link
                  href="/register?callbackUrl=%2Fcerita%3FrestoreDraft%3D1"
                  onClick={() => setShowAuthModal(false)}
                  className="inline-flex flex-1 items-center justify-center rounded-full border-[2px] border-[#BC5224] bg-white px-5 py-3 text-sm font-medium text-[#BC5224] transition-colors hover:bg-[#EAE2D6]"
                >
                  Daftar
                </Link>

                <Link
                  href="/login?callbackUrl=%2Fcerita%3FrestoreDraft%3D1&reason=catatan"
                  onClick={() => setShowAuthModal(false)}
                  className="inline-flex flex-1 items-center justify-center rounded-full bg-[#BC5224] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#A3451C]"
                >
                  Login
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}