'use client';

import React from 'react';
import { MapPin, Ticket, Volume2, Star, Heart, ArrowRight } from 'lucide-react';

export const DEFAULT_QUIET_PLACE_IMAGE =
  'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80';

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
  image_url?: string | null;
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
  const coverImage = place.image_url?.trim() || DEFAULT_QUIET_PLACE_IMAGE;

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
      className={`group relative cursor-pointer rounded-2xl overflow-hidden transition-all duration-300 border flex flex-col justify-between ${
        isSelected
          ? 'bg-gradient-to-r from-[#C88446] to-[#B64918] text-white border-transparent shadow-lg'
          : 'bg-[#F4EFE6] hover:bg-gradient-to-r hover:from-[#C88446] hover:to-[#B64918] text-[#2C241E] hover:text-white border-[#E5DEC9] shadow-sm hover:shadow-lg'
      }`}
    >
      <div>
        {/* Foto Tempat Tenang */}
        <div className="relative h-48 w-full overflow-hidden bg-[#E5DEC9]">
          <img
            src={coverImage}
            alt={place.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

          {/* Badges di atas foto */}
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#FAF7F2]/95 text-[#6B4E35] shadow-xs">
                {details.place_category}
              </span>

              {details.noise_level && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-[#EAE3D5]/95 text-[#5A4D41] shadow-xs">
                  <Volume2 className="w-3.5 h-3.5" />
                  {details.noise_level}
                </span>
              )}

              {avgRating && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100/95 text-amber-800 shadow-xs">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {avgRating} ({approvedReviews.length})
                </span>
              )}
            </div>

            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(place.id);
                }}
                aria-label="Simpan tempat tenang favorit"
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
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-2.5">
            <h3
              className={`font-serif text-2xl tracking-tight leading-snug transition-colors ${
                isSelected
                  ? 'text-white'
                  : 'text-[#B64918] group-hover:text-white'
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

          <p
            className={`text-xs leading-relaxed line-clamp-2 transition-colors ${
              isSelected
                ? 'text-white/90'
                : 'text-[#5C534A] group-hover:text-white/90'
            }`}
          >
            {details.ambiance ||
              'Ruang tenang untuk beristirahat sejenak, menenangkan pikiran, dan melepas penat.'}
          </p>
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