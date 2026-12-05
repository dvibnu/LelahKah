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

  return (
    <div
      onClick={() => onSelect(clinic)}
      className={`group relative cursor-pointer rounded-2xl p-6 transition-all duration-300 border ${
        isSelected
          ? 'bg-gradient-to-r from-[#C88446] to-[#B64918] text-white border-transparent shadow-lg'
          : 'bg-[#F4EFE6] hover:bg-gradient-to-r hover:from-[#C88446] hover:to-[#B64918] text-[#2C241E] hover:text-white border-[#E5DEC9] shadow-sm hover:shadow-lg'
      }`}
    >
      {/* Baris 1: Badges Atribut Klinis & Favorit */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
              isSelected
                ? 'bg-white/20 text-white'
                : 'bg-[#E7DEC8] text-[#6B4E35] group-hover:bg-white/20 group-hover:text-white'
            }`}
          >
            {details.facility_type}
          </span>

          {details.bpjs_accepted && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
                isSelected
                  ? 'bg-emerald-500/30 text-white'
                  : 'bg-emerald-100 text-emerald-800 group-hover:bg-white/20 group-hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              BPJS
            </span>
          )}

          {details.emergency_available && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
                isSelected
                  ? 'bg-rose-500/30 text-white'
                  : 'bg-rose-100 text-rose-800 group-hover:bg-white/20 group-hover:text-white'
              }`}
            >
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
            className={`p-1.5 rounded-full transition-colors ${
              isSelected
                ? 'hover:bg-white/20 text-white'
                : 'hover:bg-black/5 text-[#8C6D53] group-hover:text-white'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${
                isFavorited ? 'fill-current text-rose-500 group-hover:text-white' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* Baris 2: Nama Klinik & Lokasi */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-3">
        <h3
          className={`font-serif text-2xl tracking-tight leading-snug transition-colors ${
            isSelected ? 'text-white' : 'text-[#B64918] group-hover:text-white'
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

      {/* Baris 3: Daftar Layanan dari service_catalog */}
      <div className="flex flex-wrap gap-1.5 mb-4">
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

      {/* Baris 4: Rentang Harga & Tombol Lihat Lebih Lanjut */}
      <div
        className={`pt-3 border-t flex items-center justify-between gap-4 transition-colors ${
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