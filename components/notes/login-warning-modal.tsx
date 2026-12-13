'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Lock, X } from 'lucide-react';

export type LoginWarningVariant = 'guest' | 'session-expired';

interface LoginWarningModalProps {
  open: boolean;
  variant?: LoginWarningVariant;
  onClose: () => void;
  onLogin: () => void;
  onRegister?: () => void;
}

const CONTENT: Record<
  LoginWarningVariant,
  {
    title: string;
    description: string;
    primaryLabel: string;
    showRegister: boolean;
  }
> = {
  guest: {
    title: 'Masuk dulu, yuk',
    description:
      'Untuk membuat dan menyimpan catatan, kamu perlu masuk ke akunmu terlebih dahulu. Catatanmu privat dan hanya bisa dilihat olehmu.',
    primaryLabel: 'Masuk',
    showRegister: true,
  },
  'session-expired': {
    title: 'Sesi kamu sudah berakhir',
    description:
      'Sesi login kamu sudah habis. Draf catatanmu sudah kami simpan sementara. Masuk kembali untuk melanjutkan dan menyimpannya.',
    primaryLabel: 'Masuk lagi',
    showRegister: false,
  },
};

export default function LoginWarningModal({
  open,
  variant = 'guest',
  onClose,
  onLogin,
  onRegister,
}: LoginWarningModalProps) {
  const content = CONTENT[variant];
  const Icon = variant === 'session-expired' ? AlertCircle : Lock;

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-warning-title"
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-[#FDFBF8] p-6 shadow-xl sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup peringatan"
              className="absolute right-4 top-4 cursor-pointer rounded-full p-1.5 text-[#5C4D46] transition-colors hover:bg-[#EAE2D6]"
            >
              <X size={18} />
            </button>

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF2E4] text-[#BC5224]">
              <Icon size={22} />
            </div>

            <h2
              id="login-warning-title"
              className="mt-4 text-center font-serif text-2xl text-[#2A1D18]"
            >
              {content.title}
            </h2>

            <p className="mt-2 text-center text-sm leading-relaxed text-[#6E5D55]">
              {content.description}
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 cursor-pointer rounded-full border border-[#DDD3C6] px-5 py-2.5 text-sm font-medium text-[#5C4D46] transition-colors hover:bg-[#EAE2D6]"
              >
                Nanti saja
              </button>

              <button
                type="button"
                onClick={onLogin}
                className="flex-1 cursor-pointer rounded-full bg-[#BC5224] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#A3451C]"
              >
                {content.primaryLabel}
              </button>
            </div>

            {content.showRegister && onRegister && (
              <p className="mt-4 text-center text-xs text-[#6E5D55]">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={onRegister}
                  className="cursor-pointer font-semibold text-[#2A1D18] underline"
                >
                  Daftar
                </button>
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
