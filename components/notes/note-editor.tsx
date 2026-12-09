
'use client';

import { useEffect, useRef, useState } from 'react';
import type { JSONContent } from '@tiptap/core';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import { Highlighter } from 'lucide-react';

const HIGHLIGHT_COLORS = [
  { value: '#FFF2A6', label: 'Kuning pastel' },
  { value: '#FFDCC8', label: 'Persik pastel' },
  { value: '#F8D5E5', label: 'Merah muda pastel' },
  { value: '#CDEEDB', label: 'Hijau mint pastel' },
  { value: '#DDD6F5', label: 'Lavender pastel' },
] as const;

interface NoteEditorProps {
  initialContent?: JSONContent;
  backgroundClass?: string;
  onSave: (contentJson: JSONContent, plainText: string) => void;
}

export default function NoteEditor({
  initialContent,
  backgroundClass = 'bg-[#FF9B1B]', 
  onSave,
}: NoteEditorProps) {
  const [selectedHighlightColor, setSelectedHighlightColor] = useState<string>(
    HIGHLIGHT_COLORS[0].value,
  );
  const [isHighlightMenuOpen, setIsHighlightMenuOpen] = useState(false);
  const highlightMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isHighlightMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        highlightMenuRef.current &&
        !highlightMenuRef.current.contains(event.target as Node)
      ) {
        setIsHighlightMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isHighlightMenuOpen]);

  // 1. Inisialisasi editor Tiptap
  const editor = useEditor({
    extensions: [
      StarterKit,
      Highlight.configure({ multicolor: true }),
    ],

    // Jika membuat catatan baru, mulai dari dokumen kosong
    content: initialContent ?? {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
        },
      ],
    },

    // Mencegah masalah hydration pada Next.js
    immediatelyRender: false,

    shouldRerenderOnTransaction: true,
  });

  // Editor belum selesai diinisialisasi
  if (!editor) {
    return <p>Menyiapkan editor...</p>;
  }

  const activeHighlightColor =
    (editor.getAttributes('highlight').color as string | undefined) ??
    selectedHighlightColor;

  return (
    <div className="space-y-4">

      {/* TOOLBAR */}
      <div
        className="flex flex-wrap items-center gap-2
        rounded-xl border border-[#DDD3C6]
        bg-white p-3"
        role="toolbar"
        aria-label="Formatting toolbar"
      >

        {/* BOLD */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor.chain().focus().toggleBold().run()
          }
          aria-pressed={editor.isActive('bold')}
          className={`h-9 w-9 rounded-lg border font-bold
            ${editor.isActive('bold')
              ? 'bg-[#EAE2D6] border-[#B65E2B]'
              : 'bg-white border-[#DDD3C6]'
            }`}
        >
          B
        </button>

        {/* ITALIC */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor.chain().focus().toggleItalic().run()
          }
          aria-pressed={editor.isActive('italic')}
          className={`h-9 w-9 rounded-lg border italic
            ${editor.isActive('italic')
              ? 'bg-[#EAE2D6] border-[#B65E2B]'
              : 'bg-white border-[#DDD3C6]'
            }`}
        >
          I
        </button>

        {/* UNDERLINE */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor.chain().focus().toggleUnderline().run()
          }
          aria-label="Underline"
          aria-pressed={editor.isActive('underline')}
          title="Underline"
          className={`h-9 w-9 rounded-lg border underline
            ${editor.isActive('underline')
              ? 'bg-[#EAE2D6] border-[#B65E2B]'
              : 'bg-white border-[#DDD3C6]'
            }`}
        >
          U
        </button>

        {/* HIGHLIGHT */}
        <div ref={highlightMenuRef} className="relative flex items-center">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (editor.isActive('highlight')) {
                editor.chain().focus().unsetHighlight().run();
                setIsHighlightMenuOpen(false);
                return;
              }
              setIsHighlightMenuOpen((prev) => !prev);
            }}
            aria-label="Highlight"
            aria-expanded={isHighlightMenuOpen}
            aria-haspopup="true"
            aria-pressed={editor.isActive('highlight')}
            title="Highlight"
            className={`relative flex h-9 w-9 items-center justify-center rounded-lg border
              ${editor.isActive('highlight') || isHighlightMenuOpen
                ? 'bg-[#EAE2D6] border-[#B65E2B]'
                : 'bg-white border-[#DDD3C6]'
              }`}
          >
            <Highlighter size={16} />
            <span
              className="absolute bottom-1 h-1 w-5 rounded-full"
              style={{ backgroundColor: activeHighlightColor }}
            />
          </button>

          {isHighlightMenuOpen && (
            <div
              className="absolute left-full top-1/2 z-20 ml-2 flex -translate-y-1/2 items-center gap-1.5 rounded-xl border border-[#DDD3C6] bg-white px-2.5 py-2 shadow-md"
              role="group"
              aria-label="Pilih warna highlight"
            >
              {HIGHLIGHT_COLORS.map((color) => {
                const isSelected = activeHighlightColor === color.value;

                return (
                  <button
                    key={color.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (editor.isActive('highlight', { color: color.value })) {
                        editor.chain().focus().unsetHighlight().run();
                      } else {
                        setSelectedHighlightColor(color.value);
                        editor.chain().focus().setHighlight({ color: color.value }).run();
                      }
                      setIsHighlightMenuOpen(false);
                    }}
                    title={color.label}
                    aria-label={`Highlight ${color.label}`}
                    aria-pressed={isSelected}
                    className={`h-6 w-6 rounded-full border border-[#DDD3C6] transition-transform
                      ${isSelected
                        ? 'ring-2 ring-[#2A1D18] ring-offset-1 scale-110'
                        : 'hover:scale-105'
                      }`}
                    style={{ backgroundColor: color.value }}
                  />
                );
              })}
            </div>
          )}
        </div>
      

      </div>

      {/* AREA EDITOR */}
      <div
        className={`min-h-[220px] border border-gray-300 p-6 sm:p-10 ${backgroundClass}`}
      >
        {/* Kertas putih */}
        <div className="min-h-[180px] bg-white px-4 pb-6 pt-4">

          <EditorContent editor={editor} />
        </div>
      </div>

      {/* TOMBOL SIMPAN */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            onSave(
              editor.getJSON(),
              editor.getText()
            )
          }
          className="rounded-full bg-[#281B15]
          px-6 py-2.5 text-sm font-medium text-white
          transition hover:bg-[#493027]"
        >
          Simpan Catatan
        </button>
      </div>

    </div>
  );
}
