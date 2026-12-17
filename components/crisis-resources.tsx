'use client';

import { useEffect } from 'react';
import { PhoneCall, X } from 'lucide-react';
import {
  CRISIS_DISCLAIMER,
  CRISIS_RESOURCES,
} from '@/lib/safety/resources';

type ModalLevel = 'high' | 'critical';

interface CrisisResourcesModalProps {
  open: boolean;
  onClose: () => void;
  /** Menentukan penekanan visual saat popup muncul otomatis. */
  level?: ModalLevel;
  /** Pesan penenang di atas daftar kontak. */
  message?: string;
}

const DEFAULT_MESSAGE =
  'Jika kamu atau orang terdekat sedang berada dalam kondisi darurat emosional atau berisiko menyakiti diri sendiri atau orang lain, segera hubungi layanan bantuan profesional berikut:';

const LEVEL_STYLES: Record<
  ModalLevel,
  { badge: string; border: string; cta: string }
> = {
  high: {
    badge: 'bg-rose-100 text-rose-700',
    border: 'border-[#DC2626]/40',
    cta: 'bg-[#B91C1C] hover:bg-[#991B1B] text-white',
  },
  critical: {
    badge: 'bg-[#7F1D1D] text-white',
    border: 'border-[#991B1B]/50',
    cta: 'bg-[#991B1B] hover:bg-[#7F1D1D] text-white',
  },
};

export default function CrisisResourcesModal({
  open,
  onClose,
  level,
  message = DEFAULT_MESSAGE,
}: CrisisResourcesModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const styles = level ? LEVEL_STYLES[level] : null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crisis-modal-title"
        aria-describedby="crisis-modal-message"
        onClick={(event) => event.stopPropagation()}
        className={`bg-[#FAF7F2] border ${
          styles ? styles.border : 'border-[#E5DEC9]'
        } rounded-3xl max-w-md w-full p-6 shadow-2xl`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-xs font-semibold px-3 py-1 rounded-full ${
              styles ? styles.badge : 'bg-rose-100 text-rose-700'
            }`}
          >
            Bantuan Krisis 24 Jam
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup bantuan krisis"
            className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3
          id="crisis-modal-title"
          className="font-serif text-2xl text-[#2C241E] mt-3"
        >
          Kamu Tidak Sendirian
        </h3>

        <p
          id="crisis-modal-message"
          className="text-sm text-[#5C534A] mt-2 leading-relaxed"
        >
          {message}
        </p>

        <div className="mt-4 space-y-2.5">
          {CRISIS_RESOURCES.map((resource, index) => (
            <a
              key={resource.id}
              href={resource.phoneHref}
              className={
                index === 0
                  ? 'flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#DC2626] text-white font-medium text-sm'
                  : 'flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F4EFE6] border border-[#E5DEC9] text-[#2C241E] font-medium text-sm'
              }
            >
              <span>
                {resource.name}
                <span
                  className={
                    index === 0
                      ? 'block text-[11px] font-normal text-white/80'
                      : 'block text-[11px] font-normal text-[#6E5D55]'
                  }
                >
                  {resource.description}
                </span>
              </span>
              <PhoneCall
                className={
                  index === 0
                    ? 'w-4 h-4 shrink-0'
                    : 'w-4 h-4 shrink-0 text-[#B64918]'
                }
              />
            </a>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`mt-4 w-full rounded-full px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
            styles
              ? styles.cta
              : 'bg-[#2C241E] text-white hover:bg-[#41332B]'
          }`}
        >
          Saya mengerti
        </button>

        <p className="mt-3 text-[11px] leading-relaxed text-[#6E5D55]">
          {CRISIS_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
