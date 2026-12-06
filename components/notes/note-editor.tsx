
'use client';

import type { JSONContent } from '@tiptap/core';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, TextStyle } from '@tiptap/extension-text-style';

interface NoteEditorProps {
  initialContent?: JSONContent;
  onSave: (contentJson: JSONContent, plainText: string) => void;
}

export default function NoteEditor({
  initialContent,
  onSave,
}: NoteEditorProps) {

  // 1. Inisialisasi editor Tiptap
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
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
  });

  // Editor belum selesai diinisialisasi
  if (!editor) {
    return <p>Menyiapkan editor...</p>;
  }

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

        {/* PEMBATAS */}
        <div className="h-7 w-px bg-[#DDD3C6]" />

        {/* WARNA TINTA */}
        <label className="flex items-center gap-2 text-xs text-[#5C4D46]">
          Warna tinta

          <input
            type="color"
            aria-label="Pilih warna tinta"
            value={
              editor.getAttributes('textStyle').color ?? '#2A1D18'
            }
            onChange={(e) =>
              editor.chain()
                .focus()
                .setColor(e.target.value)
                .run()
            }
            className="h-9 w-9 cursor-pointer rounded-lg border-0"
          />
        </label>

        {/* RESET WARNA TINTA */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor.chain().focus().unsetColor().run()
          }
          className="rounded-lg border border-[#DDD3C6]
          px-3 py-2 text-xs text-[#5C4D46]"
        >
          Reset warna
        </button>

      </div>

      {/* AREA EDITOR */}
      <div className="min-h-[220px] rounded-xl
        border border-[#DDD3C6] bg-white p-4">

        <EditorContent editor={editor} />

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
