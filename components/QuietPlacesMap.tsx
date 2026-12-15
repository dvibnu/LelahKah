'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import {
  DEFAULT_QUIET_PLACE_IMAGE,
  QuietPlaceItem,
} from '@/components/tempattenangcard';

interface QuietPlacesMapProps {
  places: QuietPlaceItem[];
  userCoords: { lat: number; lng: number } | null;
  onSelectPlace: (place: QuietPlaceItem) => void;
  onRequestLocate?: () => void;
}

// Layar kecil atau perangkat sentuh memakai interaksi ketuk-sekali untuk
// membuka popup, lalu ketuk-dua-kali untuk membuka detail tempat.
const COMPACT_MAP_MEDIA_QUERY =
  '(max-width: 767px), (hover: none) and (pointer: coarse)';
const SINGLE_TAP_POPUP_DELAY_MS = 250;

function getDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default function QuietPlacesMap({
  places,
  userCoords,
  onSelectPlace,
  onRequestLocate,
}: QuietPlacesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const hasFittedInitialBoundsRef = useRef<boolean>(false);
  const onSelectRef = useRef(onSelectPlace);
  const [isCompactViewport, setIsCompactViewport] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia(COMPACT_MAP_MEDIA_QUERY).matches
  );

  useEffect(() => {
    onSelectRef.current = onSelectPlace;
  }, [onSelectPlace]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(COMPACT_MAP_MEDIA_QUERY);
    const updateViewport = () => setIsCompactViewport(mediaQuery.matches);

    updateViewport();
    mediaQuery.addEventListener('change', updateViewport);

    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  // Inisialisasi peta Leaflet sekali saat mount
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const defaultCenter: [number, number] = userCoords
      ? [userCoords.lat, userCoords.lng]
      : [-6.9933, 110.4203];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Render marker tempat tenang & marker live posisi berdiri user
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    let pendingSingleTapPopup: ReturnType<typeof setTimeout> | null = null;
    const clearPendingSingleTapPopup = () => {
      if (pendingSingleTapPopup) {
        clearTimeout(pendingSingleTapPopup);
        pendingSingleTapPopup = null;
      }
    };

    layerGroup.clearLayers();
    userMarkerRef.current = null;
    const boundsPoints: L.LatLngExpression[] = [];

    // 1. Marker Titik Berdiri User (Ikon Manusia Biru + Label "Kamu" + Radar Pulse)
    if (userCoords) {
      const userIcon = L.divIcon({
        className: 'custom-user-person-marker',
        html: `
          <div style="position:relative;width:48px;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;">
            <span style="position:absolute;top:4px;width:42px;height:42px;border-radius:9999px;background:rgba(37,99,235,0.28);animation:userRadarPulse 2s ease-out infinite;"></span>
            <div style="position:relative;width:36px;height:36px;border-radius:9999px;background:#1D4ED8;border:3px solid #FFFFFF;box-shadow:0 4px 14px rgba(29,78,216,0.45);display:flex;align-items:center;justify-content:center;color:#FFFFFF;">
              <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="5" r="2.5"></circle>
                <path d="M9 20v-5l-1.5-3.5A2 2 0 0 1 9.35 9h5.3a2 2 0 0 1 1.85 2.5L15 15v5"></path>
              </svg>
            </div>
            <span style="margin-top:2px;padding:1px 6px;border-radius:9999px;background:#1E3A8A;color:#FFFFFF;font-size:9px;font-weight:700;letter-spacing:0.02em;box-shadow:0 1px 4px rgba(0,0,0,0.25);white-space:nowrap;">
              Kamu
            </span>
          </div>
        `,
        iconSize: [48, 58],
        iconAnchor: [24, 24],
        popupAnchor: [0, -24],
      });

      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: userIcon,
        zIndexOffset: 1000,
      });

      userMarker.bindPopup(
        `<div style="font-family:system-ui,sans-serif;padding:4px 6px;text-align:center;">
          <strong style="font-size:12px;color:#1D4ED8;display:block;">Posisi Berdirimu Saat Ini</strong>
          <span style="font-size:10px;color:#5C534A;">Terpantau secara live</span>
        </div>`,
        { closeButton: false }
      );

      userMarker.on('mouseover', () => userMarker.openPopup());
      userMarker.on('mouseout', () => userMarker.closePopup());

      userMarker.addTo(layerGroup);
      userMarkerRef.current = userMarker;
      boundsPoints.push([userCoords.lat, userCoords.lng]);
    }

    // 2. Marker Semua Tempat Tenang (Lingkaran Merah-Putih)
    places.forEach((place) => {
      if (!place.lat || !place.lng) return;

      const placeIcon = L.divIcon({
        className: 'custom-quiet-place-marker',
        html: `
          <div class="quiet-pin-dot" style="
            width:28px;
            height:28px;
            border-radius:9999px;
            background:#DC2626;
            border:3px solid #FFFFFF;
            box-shadow:0 3px 10px rgba(0,0,0,0.32);
            display:flex;
            align-items:center;
            justify-content:center;
            cursor:pointer;
            transition:transform 0.18s ease;
          ">
            <span style="width:9px;height:9px;border-radius:9999px;background:#FFFFFF;display:block;"></span>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -16],
      });

      const marker = L.marker([place.lat, place.lng], {
        icon: placeIcon,
      });

      const coverImage = place.image_url?.trim() || DEFAULT_QUIET_PLACE_IMAGE;
      const distanceLabel = userCoords
        ? `${getDistanceKm(
            userCoords.lat,
            userCoords.lng,
            place.lat,
            place.lng
          ).toFixed(1)} km darimu`
        : escapeHtml(place.city);
      const detailHint = isCompactViewport
        ? 'Ketuk dua kali untuk detail'
        : 'Klik untuk detail';

      const popupHtml = `
        <div style="width:${isCompactViewport ? 280 : 230}px;max-width:calc(100vw - 50px);font-family:system-ui,-apple-system,sans-serif;overflow:hidden;border-radius:12px;background:#FAF7F2;color:#2C241E;">
          <div style="position:relative;height:96px;width:100%;background:#E5DEC9;">
            <img src="${escapeHtml(coverImage)}" alt="${escapeHtml(
        place.name
      )}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            <span style="position:absolute;top:8px;left:8px;background:rgba(250,247,242,0.95);color:#6B4E35;font-size:10px;font-weight:600;padding:2px 8px;border-radius:9999px;">
              ${escapeHtml(place.quiet_places.place_category)}
            </span>
          </div>
          <div style="padding:10px 12px;">
            <div style="font-size:13px;font-weight:700;color:#B64918;line-height:1.3;margin-bottom:3px;">
              ${escapeHtml(place.name)}
            </div>
            <div style="font-size:11px;color:#5C534A;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:6px;">
              ${escapeHtml(place.address)}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid #E5DEC9;font-size:11px;">
              <span style="font-weight:600;color:#2C241E;">${distanceLabel}</span>
              <span style="font-weight:600;color:#B64918;">${detailHint}</span>
            </div>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, {
        closeButton: false,
        offset: [0, -4],
        className: 'quiet-place-hover-popup',
      });

      marker.on('mouseover', () => {
        if (!isCompactViewport) marker.openPopup();
      });
      marker.on('mouseout', () => {
        if (!isCompactViewport) marker.closePopup();
      });
      marker.on('click', () => {
        if (!isCompactViewport) {
          onSelectRef.current(place);
          return;
        }

        // Tunda popup agar ketukan kedua tetap mengenai marker yang sama.
        clearPendingSingleTapPopup();
        pendingSingleTapPopup = setTimeout(() => {
          pendingSingleTapPopup = null;
          marker.openPopup();
        }, SINGLE_TAP_POPUP_DELAY_MS);
      });
      marker.on('dblclick', (event) => {
        if (!isCompactViewport) return;

        clearPendingSingleTapPopup();
        L.DomEvent.stop(event.originalEvent);
        onSelectRef.current(place);
      });

      marker.addTo(layerGroup);
      boundsPoints.push([place.lat, place.lng]);
    });

    // 3. Sesuaikan area pandang peta agar titik user & tempat tenang terlihat
    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14, { animate: true });
      hasFittedInitialBoundsRef.current = true;
    } else if (boundsPoints.length > 1) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15, animate: true });
      hasFittedInitialBoundsRef.current = true;
    } else if (!hasFittedInitialBoundsRef.current) {
      map.setView([-6.9933, 110.4203], 12);
    }

    return clearPendingSingleTapPopup;
  }, [places, userCoords, isCompactViewport]);

  const handleFocusUserLocation = () => {
    const map = mapInstanceRef.current;
    if (userCoords && map) {
      map.setView([userCoords.lat, userCoords.lng], 15, { animate: true });
      userMarkerRef.current?.openPopup();
    } else if (onRequestLocate) {
      onRequestLocate();
    }
  };

  return (
    <div className="relative w-full h-[380px] rounded-2xl overflow-hidden border border-[#DED5C3] shadow-sm bg-[#EAE4D7] z-0">
      <style jsx global>{`
        @keyframes userRadarPulse {
          0% {
            transform: scale(0.75);
            opacity: 0.85;
          }
          100% {
            transform: scale(1.75);
            opacity: 0;
          }
        }
        .quiet-place-hover-popup .leaflet-popup-content-wrapper {
          padding: 0;
          border-radius: 14px;
          background: #faf7f2;
          border: 1px solid #ded5c3;
          box-shadow: 0 10px 25px -5px rgba(44, 36, 30, 0.22);
          overflow: hidden;
        }
        .quiet-place-hover-popup .leaflet-popup-content {
          margin: 0;
          width: auto !important;
        }
        .quiet-place-hover-popup .leaflet-popup-tip {
          background: #faf7f2;
        }
        .custom-quiet-place-marker:hover .quiet-pin-dot {
          transform: scale(1.22);
        }
      `}</style>
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Tombol Fokus ke Posisi Berdiri User di pojok kanan atas */}
      <button
        type="button"
        onClick={handleFocusUserLocation}
        title="Pusatkan peta ke titik berdirimu"
        className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F2]/95 hover:bg-white text-[#1D4ED8] border border-[#DED5C3] shadow-xs text-[11px] font-semibold transition-colors cursor-pointer backdrop-blur-xs"
      >
        <LocateFixed className="w-3.5 h-3.5" />
        <span>{userCoords ? 'Posisiku' : 'Tampilkan Posisiku'}</span>
      </button>

      {/* Legenda Peta di pojok kiri bawah */}
      <div className="absolute bottom-3 left-3 z-[400] flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-[#FAF7F2]/95 border border-[#DED5C3] shadow-xs text-[11px] font-medium text-[#2C241E] backdrop-blur-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#1D4ED8] border-2 border-white shadow-2xs inline-block" />
          Posisimu (Live)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-[#DC2626] border-2 border-white shadow-2xs inline-block" />
          Tempat Tenang
        </span>
      </div>
    </div>
  );
}