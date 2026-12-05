'use client';

import React from 'react';
import { MapPin, Ticket, Volume2, Star, Heart, ArrowRight } from 'lucide-react';

export interface QuietPlaceReviewSummary {
  calm_rating: number;
  crowd_level: string | null;
  moderation_status: string;
}

export interface QuietPlaceItem {
  id: string;
  name: string;
  city: string;
  district: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website_url: string | null;
  quiet_places: {
    place_category: string;
    noise_level: string | null;
    entry_fee_type: string | null;
    ambiance: string | null;
    accessibility_notes: string | null;
    quiet_place_reviews: QuietPlaceReviewSummary[];
  };
}

interface QuietPlaceCardProps {
  place: QuietPlaceItem;
  isSelected?: boolean;
  isFavorited?: boolean;
  onSelect: (place: QuietPlaceItem) => void;
  onToggleFavorite?: (locationId: string) => void;
}

export function QuietPlaceCard({
  place,
  isSelected = false,
  isFavorited = false,
  onSelect,
  onToggleFavorite,
}: QuietPlaceCardProps) {
  const details = place.quiet_places;

  // Hitung rata-rata calm_rating dari review yang approved
  const approvedReviews = (details.quiet_place_reviews || []).filter(
    (r) => r.moderation_status === 'approved'
  );
  const avgRating =
    approvedReviews.length > 0
      ? (
          approvedReviews.reduce((sum, r) => sum + r.calm_rating, 0) /
          approvedReviews.length
        ).toFixed(1)
      : null;

  return (
    <div
      onClick={() => onSelect(place)}
      className={`group relative cursor-pointer rounded-2xl p-6 transition-all duration-300 border ${
        isSelected
          ? 'bg-gradient-to-r from-[#C88446] to-[#B64918] text-white border-transparent shadow-lg'
          : 'bg-[#F4EFE6] hover:bg-gradient-to-r hover:from-[#C88446] hover:to-[#B64918] text-[#2C241E] hover:text-white border-[#E5DEC9] shadow-sm hover:shadow-lg'
      }`}
    >
      {/* Baris 1: Kategori Tempat, Tingkat Kebisingan & Tombol Favorit */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* place_category */}
          <span
            className={`text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
              isSelected
                ? 'bg-white/20 text-white'
                : 'bg-[#E7DEC8] text-[#6B4E35] group-hover:bg-white/20 group-hover:text-white'
            }`}
          >
            {details.place_category}
          </span>

          {/* noise_level */}
          {details.noise_level && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
                isSelected
                  ? 'bg-white/20 text-white'
                  : 'bg-[#EAE3D5] text-[#5A4D41] group-hover:bg-white/20 group-hover:text-white'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {details.noise_level}
            </span>
          )}

          {/* Rata-rata calm_rating */}
          {avgRating && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors ${
                isSelected
                  ? 'bg-amber-400/30 text-white'
                  : 'bg-amber-100 text-amber-800 group-hover:bg-white/20 group-hover:text-white'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current" />
              {avgRating} ({approvedReviews.length})
            </span>
          )}
        </div>

        {/* Tombol Favorites */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(place.id);
            }}
            aria-label="Simpan tempat tenang favorit"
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

      {/* Baris 2: Nama Tempat & Lokasi */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-2.5">
        <h3
          className={`font-serif text-2xl tracking-tight leading-snug transition-colors ${
            isSelected ? 'text-white' : 'text-[#B64918] group-hover:text-white'
          }`}
        >
          {place.name}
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
            {place.district ? `${place.district}, ` : ''}
            {place.city}
          </span>
        </div>
      </div>

      {/* Baris 3: Deskripsi Suasana (ambiance) */}
      <p
        className={`text-xs leading-relaxed line-clamp-2 mb-4 transition-colors ${
          isSelected
            ? 'text-white/90'
            : 'text-[#5C534A] group-hover:text-white/90'
        }`}
      >
        {details.ambiance ||
          'Ruang tenang untuk beristirahat sejenak, menenangkan pikiran, dan melepas penat.'}
      </p>

      {/* Baris 4: Biaya Masuk (entry_fee_type) & CTA */}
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
          <Ticket className="w-3.5 h-3.5 shrink-0" />
          <span>{details.entry_fee_type || 'Gratis'}</span>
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