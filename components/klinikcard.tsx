'use client';

import React from 'react';
import {
  MapPin,
  Tag,
  Heart,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

export const DEFAULT_CLINIC_IMAGE =
  'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80';

export interface ClinicOffering {
  price_min: number | null;
  price_max: number | null;
  is_active: boolean;
  service_catalog: {
    id: string;
    code: string;
    name: string;
    description: string | null;
  };
}

export interface ClinicItem {
  id: string;
  name: string;
  city: string;
  district: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website_url: string | null;
  image_url?: string | null;
  clinics: {
    facility_type: string;
    bpjs_accepted: boolean;
    emergency_available: boolean;
    operating_hours: Record<string, string>;
    clinic_service_offerings: ClinicOffering[];
  };
}

interface ClinicCardProps {
  clinic: ClinicItem;
  isSelected?: boolean;
  isFavorited?: boolean;
  onSelect: (clinic: ClinicItem) => void;
  onToggleFavorite?: (locationId: string) => void;
}

export function formatRupiah(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getClinicPriceRange(offerings: ClinicOffering[]) {
  const active = (offerings || []).filter((o) => o.is_active);
  const mins = active
    .map((o) => o.price_min)
    .filter((v): v is number => v !== null);
  const maxs = active
    .map((o) => o.price_max)
    .filter((v): v is number => v !== null);

  if (mins.length === 0) return 'Hubungi klinik untuk tarif';
  const minPrice = Math.min(...mins);
  const maxPrice = maxs.length > 0 ? Math.max(...maxs) : minPrice;

  if (minPrice === 0 && maxPrice === 0) return 'Gratis / Ditanggung BPJS';
  if (minPrice === maxPrice) return formatRupiah(minPrice);
  return `${formatRupiah(minPrice)} - ${formatRupiah(maxPrice)}`;
}

export function ClinicCard({
  clinic,
  isSelected = false,
  isFavorited = false,
  onSelect,
  onToggleFavorite,
}: ClinicCardProps) {
  const details = clinic.clinics;
  const activeOfferings = (details.clinic_service_offerings || []).filter(
    (o) => o.is_active
  );
  const priceLabel = getClinicPriceRange(activeOfferings);
  const coverImage = clinic.image_url?.trim() || DEFAULT_CLINIC_IMAGE;

  return (
    <div
      onClick={() => onSelect(clinic)}
      className={`group relative cursor-pointer rounded-2xl overflow-hidden transition-all duration-300 border flex flex-col justify-between ${
        isSelected
          ? 'bg-gradient-to-r from-[#C88446] to-[#B64918] text-white border-transparent shadow-lg'
          : 'bg-[#F4EFE6] hover:bg-gradient-to-r hover:from-[#C88446] hover:to-[#B64918] text-[#2C241E] hover:text-white border-[#E5DEC9] shadow-sm hover:shadow-lg'
      }`}
    >
      <div>
        {/* Foto Gedung / Klinik */}
        <div className="relative h-48 w-full overflow-hidden bg-[#E5DEC9]">
          <img
            src={coverImage}
            alt={clinic.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

          {/* Badges di atas foto */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#FAF7F2]/95 text-[#6B4E35] shadow-xs">
                {details.facility_type}
              </span>

              {details.bpjs_accepted && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-100/95 text-emerald-800 shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  BPJS
                </span>
              )}

              {details.emergency_available && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-rose-100/95 text-rose-800 shadow-xs">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Darurat 24 Jam
                </span>
              )}
            </div>

            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(clinic.id);
                }}
                aria-label="Simpan klinik favorit"
                className="p-2 rounded-full bg-white/90 hover:bg-white text-[#8C6D53] shadow-xs transition-colors cursor-pointer"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isFavorited ? 'fill-current text-rose-500' : ''
                  }`}
                />
              </button>
            )}
          </div>
        </div>

        {/* Konten Card */}
        <div className="p-6 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-3">
            <h3
              className={`font-serif text-2xl tracking-tight leading-snug transition-colors ${
                isSelected
                  ? 'text-white'
                  : 'text-[#B64918] group-hover:text-white'
              }`}
            >
              {clinic.name}
            </h3>

            <div
              className={`flex items-center gap-1.5 text-xs shrink-0 transition-colors ${
                isSelected
                  ? 'text-white/90'
                  : 'text-[#5C534A] group-hover:text-white/90'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>
                {clinic.district ? `${clinic.district}, ` : ''}
                {clinic.city}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeOfferings.slice(0, 3).map((offering) => (
              <span
                key={offering.service_catalog.id}
                className={`text-xs px-2.5 py-1 rounded-md border transition-colors ${
                  isSelected
                    ? 'border-white/30 bg-white/10 text-white'
                    : 'border-[#DED5C3] bg-[#FAF7F2] text-[#4A4138] group-hover:border-white/30 group-hover:bg-white/10 group-hover:text-white'
                }`}
              >
                {offering.service_catalog.name}
              </span>
            ))}
            {activeOfferings.length > 3 && (
              <span
                className={`text-xs px-2 py-1 transition-colors ${
                  isSelected
                    ? 'text-white/80'
                    : 'text-[#7A6F64] group-hover:text-white/80'
                }`}
              >
                +{activeOfferings.length - 3} layanan lainnya
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Card */}
      <div
        className={`mx-6 mb-6 pt-3 border-t flex items-center justify-between gap-4 transition-colors ${
          isSelected
            ? 'border-white/20'
            : 'border-[#E5DEC9] group-hover:border-white/20'
        }`}
      >
        <div
          className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
            isSelected
              ? 'text-white'
              : 'text-[#3F3730] group-hover:text-white'
          }`}
        >
          <Tag className="w-3.5 h-3.5 shrink-0" />
          <span>{priceLabel}</span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-transform group-hover:translate-x-0.5 ${
            isSelected
              ? 'text-white'
              : 'text-[#B64918] group-hover:text-white'
          }`}
        >
          Lihat lebih lanjut
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
}