'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  HeartHandshake,
  PhoneCall,
  ShieldAlert,
  X,
} from 'lucide-react';
import CrisisResourcesModal from '@/components/crisis-resources';
import { CRISIS_DISCLAIMER, CRISIS_RESOURCES } from '@/lib/safety/resources';
import {
  RISK_LEVEL_LABEL,
  type RiskLevel,
} from '@/lib/safety/risk';

type AlertLevel = Exclude<RiskLevel, 'none'>;

interface RiskAlertProps {
  level: AlertLevel;
  onDismiss: () => void;
}

const VARIANTS: Record<
  AlertLevel,
  {
    container: string;
    badge: string;
    primaryButton: string;
    secondaryButton: string;
    title: string;
    body: string;
  }
> = {
  low: {
    container: 'border-[#EAB308]/60 bg-[#FEFCE8] text-[#713F12]',
    badge: 'bg-[#EAB308]/25 text-[#713F12]',
    primaryButton:
      'bg-[#713F12] text-white hover:bg-[#5C330F]',
    secondaryButton:
      'border border-[#EAB308]/60 text-[#713F12] hover:bg-[#FEF3C7]',
    title: 'Ada hal yang mungkin berat untukmu',
    body: 'Kalau tulisan ini terasa menumpuk, kamu bisa mencari dukungan kapan saja — tidak harus menunggu sampai terasa terlalu berat.',
  },
  medium: {
    container: 'border-[#F59E0B]/60 bg-[#FFFBEB] text-[#78350F]',
    badge: 'bg-[#F59E0B]/25 text-[#78350F]',
    primaryButton:
      'bg-[#78350F] text-white hover:bg-[#5F2A0C]',
    secondaryButton:
      'border border-[#F59E0B]/60 text-[#78350F] hover:bg-[#FEF3C7]',
    title: 'Sepertinya ini topik yang berat',
    body: 'Menuliskan ini bisa membantu meringankan. Kalau kamu butuh ditemani, layanan bantuan siap mendengarkan — kamu tidak harus sendirian.',
  },
  high: {
    container: 'border-[#DC2626]/50 bg-[#FEF2F2] text-[#7F1D1D]',
    badge: 'bg-[#DC2626] text-white',
    primaryButton: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
    secondaryButton:
      'border border-[#DC2626]/50 text-[#7F1D1D] hover:bg-[#FEE2E2]',
    title: 'Kami peduli denganmu',
    body: 'Sepertinya tulisanmu menyentuh hal yang sangat berat. Kalau kamu sedang berpikir untuk menyakiti diri sendiri atau orang lain, kamu tidak sendirian — bantuan bisa dijangkau sekarang.',
  },
  critical: {
    container: 'border-[#991B1B]/60 bg-[#FEE2E2] text-[#7F1D1D]',
    badge: 'bg-[#7F1D1D] text-white',
    primaryButton: 'bg-[#991B1B] text-white hover:bg-[#7F1D1D]',
    secondaryButton:
      'border border-[#991B1B]/60 text-[#7F1D1D] hover:bg-[#FECACA]',
    title: 'Kamu tidak sendirian',
    body: 'Tulisanmu menunjukkan kamu mungkin sedang dalam bahaya. Tolong hubungi layanan darurat atau orang yang kamu percaya sekarang — keselamatanmu yang paling penting.',
  },
};

const ICONS: Record<AlertLevel, typeof AlertTriangle> = {
  low: AlertTriangle,
  medium: AlertTriangle,
  high: ShieldAlert,
  critical: HeartHandshake,
};

export default function RiskAlert({ level, onDismiss }: RiskAlertProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const variant = VARIANTS[level];
  const isElevated = level === 'high' || level === 'critical';
  const Icon = ICONS[level];
  const primaryResource = CRISIS_RESOURCES[0];

  return (
    <div
      role={isElevated ? 'alert' : 'status'}
      aria-live={isElevated ? 'assertive' : 'polite'}
      className={`rounded-2xl border p-4 ${variant.container}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${variant.badge}`}
            >
              Risiko {RISK_LEVEL_LABEL[level]}
            </span>
            <p className="text-sm font-semibold">{variant.title}</p>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed">{variant.body}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isElevated && (
              <a
                href={primaryResource.phoneHref}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${variant.primaryButton}`}
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Hubungi {primaryResource.phoneLabel}
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${variant.secondaryButton}`}
            >
              Lihat kontak bantuan
            </button>

            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full px-2 py-2 text-xs font-medium underline-offset-2 hover:underline cursor-pointer"
            >
              {isElevated ? 'Saya mengerti' : 'Sembunyikan'}
            </button>
          </div>

          {isElevated && (
            <p className="mt-3 text-[10px] leading-relaxed opacity-80">
              {CRISIS_DISCLAIMER}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup peringatan risiko"
          className="rounded-full p-1 transition-colors hover:bg-black/5 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <CrisisResourcesModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
