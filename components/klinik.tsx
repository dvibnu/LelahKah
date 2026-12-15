'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  PhoneCall,
  Filter,
  X,
  MapPin,
  Heart,
  Navigation,
} from 'lucide-react';
import { getActiveClinics } from '@/lib/queries/klinik';
import { ClinicCard, ClinicItem } from '@/components/klinikcard';
import Navbar from '@/components/navbar';

const FAVORITE_CLINICS_KEY = 'lelahkah_favorite_clinics';
const SESSION_LOCATION_KEY = 'lelahkah_clinic_session_location';
const MAX_NEARBY_KM = 25;

interface SavedSessionLocation {
  selectedCity: string;
  userCoords: { lat: number; lng: number } | null;
  detectedRegionLabel: string | null;
}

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

function extractCityOrRegency(clinic: ClinicItem): string {
  const rawRecord = clinic as unknown as Record<string, unknown>;
  if (typeof rawRecord.city === 'string' && rawRecord.city.trim()) {
    return rawRecord.city.trim();
  }
  if (typeof rawRecord.regency === 'string' && rawRecord.regency.trim()) {
    return rawRecord.regency.trim();
  }

  const address = clinic.address || '';
  const match = address.match(/\b(Kota|Kabupaten|Kab\.?)\s+[A-Za-z\s]+/i);
  if (match) {
    return match[0]
      .split(',')[0]
      .replace(/^Kab\.?\s+/i, 'Kabupaten ')
      .trim();
  }

  if (/semarang/i.test(address) || /semarang/i.test(clinic.district || '')) {
    return 'Kota Semarang';
  }
  if (/magelang/i.test(address) || /magelang/i.test(clinic.district || '')) {
    return 'Kota Magelang';
  }

  return clinic.district || 'Lainnya';
}

export default function KlinikPageContent() {
  const router = useRouter();
  const [clinics, setClinics] = useState<ClinicItem[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [detectedRegionLabel, setDetectedRegionLabel] = useState<string | null>(
    null
  );
  const [locating, setLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);

  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [onlyBpjs, setOnlyBpjs] = useState<boolean>(false);
  const [onlyEmergency, setOnlyEmergency] = useState<boolean>(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const listSectionRef = useRef<HTMLDivElement>(null);

  const saveSessionLocation = (payload: SavedSessionLocation) => {
    try {
      if (!payload.selectedCity) {
        sessionStorage.removeItem(SESSION_LOCATION_KEY);
      } else {
        sessionStorage.setItem(SESSION_LOCATION_KEY, JSON.stringify(payload));
      }
    } catch {
      // Abaikan jika sessionStorage dibatasi browser
    }
  };

  // Muat daftar klinik, pulihkan lokasi sesi tab ini, & sinkronkan favorit
  useEffect(() => {
    async function loadClinics() {
      try {
        const data = await getActiveClinics();
        setClinics((data as unknown as ClinicItem[]) || []);
      } catch (err) {
        console.error('Gagal mengambil data klinik:', err);
      } finally {
        setLoading(false);
      }
    }

    const restoreSessionLocation = () => {
      try {
        const raw = sessionStorage.getItem(SESSION_LOCATION_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as SavedSessionLocation;
        if (parsed.selectedCity) {
          setSelectedCity(parsed.selectedCity);
          setUserCoords(parsed.userCoords ?? null);
          setDetectedRegionLabel(parsed.detectedRegionLabel ?? null);
        }
      } catch {
        // Abaikan jika JSON rusak
      }
    };

    const syncFavorites = () => {
      try {
        const saved = localStorage.getItem(FAVORITE_CLINICS_KEY);
        const list: string[] = saved ? JSON.parse(saved) : [];
        setFavoriteIds(Array.isArray(list) ? list : []);
      } catch {
        setFavoriteIds([]);
      }
    };

    restoreSessionLocation();
    loadClinics();
    syncFavorites();

    window.addEventListener('focus', syncFavorites);
    window.addEventListener('storage', syncFavorites);
    return () => {
      window.removeEventListener('focus', syncFavorites);
      window.removeEventListener('storage', syncFavorites);
    };
  }, []);

  const handleToggleFavorite = (locationId: string) => {
    setFavoriteIds((prev) => {
      const updated = prev.includes(locationId)
        ? prev.filter((id) => id !== locationId)
        : [...prev, locationId];
      try {
        localStorage.setItem(FAVORITE_CLINICS_KEY, JSON.stringify(updated));
      } catch {
        // Abaikan jika storage penuh
      }
      return updated;
    });
  };

  const cities = useMemo(() => {
    const unique = new Set<string>();
    clinics.forEach((c) => {
      const city = extractCityOrRegency(c);
      if (city) unique.add(city);
    });
    return Array.from(unique).sort();
  }, [clinics]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Browser kamu tidak mendukung deteksi lokasi GPS.');
      return;
    }

    setLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const coords = { lat, lng };
        setUserCoords(coords);

        let label = 'Lokasi GPS Saat Ini';
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`
          );
          if (res.ok) {
            const geo = await res.json();
            const addr = geo.address || {};
            const region =
              addr.city ||
              addr.county ||
              addr.regency ||
              addr.town ||
              addr.state_district;
            if (region) {
              label = region;
            }
          }
        } catch {
          // Gunakan label fallback jika reverse geocoding gagal
        }

        setShowFavoritesOnly(false);
        setDetectedRegionLabel(label);
        setSelectedCity('gps_current');
        saveSessionLocation({
          selectedCity: 'gps_current',
          userCoords: coords,
          detectedRegionLabel: label,
        });
        setLocating(false);
      },
      () => {
        setLocationError(
          'Izin akses lokasi ditolak oleh browser. Silakan pilih Kota/Kabupaten secara manual pada menu pilihan.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const hasActiveSearch = trimmedQuery.length > 0;
  const hasActiveView =
    showFavoritesOnly || selectedCity !== '' || hasActiveSearch;

  const matchesSearchQuery = (c: ClinicItem) => {
    if (!trimmedQuery) return true;

    const servicesText = (c.clinics?.clinic_service_offerings || [])
      .map((o) => o.service_catalog?.name || '')
      .join(' ');

    const searchableText = [
      c.name,
      c.address,
      c.district,
      extractCityOrRegency(c),
      c.clinics?.facility_type,
      servicesText,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return searchableText.includes(trimmedQuery);
  };

  const filteredClinics = useMemo(() => {
    if (!hasActiveView) return [];

    // Mode Favorit
    if (showFavoritesOnly) {
      return clinics.filter((c) => {
        if (!favoriteIds.includes(c.id)) return false;
        if (!matchesSearchQuery(c)) return false;
        if (onlyBpjs && !c.clinics.bpjs_accepted) return false;
        if (onlyEmergency && !c.clinics.emergency_available) return false;
        return true;
      });
    }

    // Mode GPS: hanya tampilkan klinik dalam radius 25 km dari titik user
    if (selectedCity === 'gps_current' && userCoords) {
      return clinics
        .filter((c) => {
          if (!c.lat || !c.lng) return false;
          const dist = getDistanceKm(
            userCoords.lat,
            userCoords.lng,
            c.lat,
            c.lng
          );
          if (dist > MAX_NEARBY_KM) return false;
          if (!matchesSearchQuery(c)) return false;
          if (onlyBpjs && !c.clinics.bpjs_accepted) return false;
          if (onlyEmergency && !c.clinics.emergency_available) return false;
          return true;
        })
        .sort(
          (a, b) =>
            getDistanceKm(userCoords.lat, userCoords.lng, a.lat!, a.lng!) -
            getDistanceKm(userCoords.lat, userCoords.lng, b.lat!, b.lng!)
        );
    }

    // Mode Pilihan Manual per Kota / Kabupaten atau Pencarian Langsung
    return clinics.filter((c) => {
      if (
        selectedCity &&
        selectedCity !== 'all' &&
        extractCityOrRegency(c) !== selectedCity
      ) {
        return false;
      }
      if (!matchesSearchQuery(c)) return false;
      if (onlyBpjs && !c.clinics.bpjs_accepted) return false;
      if (onlyEmergency && !c.clinics.emergency_available) return false;
      return true;
    });
  }, [
    clinics,
    hasActiveView,
    showFavoritesOnly,
    favoriteIds,
    selectedCity,
    userCoords,
    trimmedQuery,
    onlyBpjs,
    onlyEmergency,
  ]);

  const scrollToClinics = () => {
    listSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenSearch = () => {
    setIsSearchOpen(true);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);
  };

  const handleCloseSearch = () => {
    setSearchQuery('');
    setIsSearchOpen(false);
  };

  const handleOpenClinicDetail = (clinic: ClinicItem) => {
    if (userCoords) {
      router.push(
        `/klinik/${clinic.id}?lat=${userCoords.lat}&lng=${userCoords.lng}`
      );
    } else {
      router.push(`/klinik/${clinic.id}`);
    }
  };

  return (
    <>
      <Navbar />

      <div className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-5">
        {/* 1. HERO BANNER */}
        <div className="relative rounded-3xl overflow-hidden min-h-[360px] md:min-h-[420px] flex items-end p-8 md:p-12 shadow-md bg-[#3B2B20]">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/hero-klinik.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1E1610]/85 via-[#1E1610]/50 to-transparent" />

          <div className="relative z-10 max-w-lg my-auto">
            <h1 className="font-serif text-4xl md:text-5xl text-white leading-tight">
              Temukan Klinik Terdekat
            </h1>
            <p className="text-sm md:text-base text-white/90 mt-3 leading-relaxed">
              Jangan memendamnya sendirian. Temukan layanan konseling psikolog,
              psikiater, dan fasilitas kesehatan mental terpercaya di sekitarmu.
            </p>

            <div className="mt-7">
              {!isSearchOpen ? (
                <button
                  type="button"
                  onClick={handleOpenSearch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 text-white border border-white/25 hover:border-white/40 backdrop-blur-md text-xs md:text-sm font-medium transition-all duration-200 shadow-xs cursor-pointer"
                >
                  <Search className="w-4 h-4 text-white/90" />
                  <span>Telusuri Klinik</span>
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    scrollToClinics();
                  }}
                  className="flex items-center gap-2 w-full max-w-md px-4 py-2.5 rounded-full bg-white/15 focus-within:bg-white/25 border border-white/25 focus-within:border-white/45 text-white shadow-sm backdrop-blur-md transition-all duration-200"
                >
                  <button
                    type="submit"
                    aria-label="Cari klinik"
                    className="text-white/85 hover:text-white cursor-pointer shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        handleCloseSearch();
                      }
                    }}
                    placeholder="Cari nama klinik, kota, atau layanan..."
                    className="w-full bg-transparent text-xs md:text-sm text-white placeholder:text-white/75 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCloseSearch}
                    aria-label="Tutup pencarian"
                    className="p-1 rounded-full hover:bg-white/15 text-white/80 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="relative z-10 ml-auto">
            <button
              type="button"
              onClick={() => setShowEmergencyModal(true)}
              aria-label="Hubungi Nomor Darurat"
              className="group flex items-center justify-end h-12 w-12 hover:w-[235px] rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-lg transition-all duration-300 ease-out overflow-hidden cursor-pointer"
            >
              <span className="whitespace-nowrap text-xs md:text-sm font-semibold opacity-0 max-w-0 group-hover:opacity-100 group-hover:max-w-[180px] group-hover:pl-5 group-hover:pr-2 transition-all duration-300 ease-out">
                Hubungi Nomor Darurat
              </span>
              <span className="w-12 h-12 flex items-center justify-center shrink-0">
                <PhoneCall className="w-5 h-5" />
              </span>
            </button>
          </div>
        </div>

        {/* 2. HEADER SECTION & MENU FAVORIT + PILIH LOKASI */}
        <div
          ref={listSectionRef}
          className="mt-12 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4 scroll-mt-20 md:scroll-mt-24"
        >
          <div>
            <h2 className="font-serif text-3xl md:text-4xl text-[#2C241E]">
              {showFavoritesOnly ? 'Klinik Favoritmu' : 'Klinik Terdekat'}
            </h2>
            <p className="text-sm text-[#5C534A] mt-1">
              {showFavoritesOnly
                ? `Menampilkan ${filteredClinics.length} klinik yang kamu simpan ke favorit.`
                : hasActiveSearch
                ? `Menampilkan ${filteredClinics.length} hasil pencarian untuk "${searchQuery.trim()}"`
                : selectedCity === 'gps_current' && detectedRegionLabel
                ? `Menampilkan layanan klinik di sekitar ${detectedRegionLabel}`
                : selectedCity && selectedCity !== 'all'
                ? `Menampilkan layanan klinik di sekitar ${selectedCity}`
                : selectedCity === 'all'
                ? 'Menampilkan semua layanan klinik yang tersedia.'
                : 'Pilih Kota/Kabupaten atau deteksi lokasimu saat ini untuk mencari layanan di sekitarmu.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Tombol Menu Favorit (bagian atas) */}
            <button
              type="button"
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                showFavoritesOnly
                  ? 'bg-[#B64918] text-white border-[#B64918]'
                  : 'bg-[#FAF7F2] text-[#2C241E] border-[#DED5C3] hover:border-[#B64918]'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  showFavoritesOnly
                    ? 'fill-current text-white'
                    : favoriteIds.length > 0
                    ? 'fill-rose-500 text-rose-500'
                    : ''
                }`}
              />
              <span>
                Favorit{favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}
              </span>
            </button>

            {/* Dropdown Pilih Kota / Kabupaten */}
            <div className="relative inline-flex items-center">
              <Filter className="w-3.5 h-3.5 text-[#5C534A] absolute left-3.5 pointer-events-none" />
              <select
                value={showFavoritesOnly ? '' : selectedCity}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  setShowFavoritesOnly(false);
                  setSelectedCity(nextCity);
                  if (nextCity !== 'gps_current') {
                    setUserCoords(null);
                    setDetectedRegionLabel(null);
                    saveSessionLocation({
                      selectedCity: nextCity,
                      userCoords: null,
                      detectedRegionLabel: null,
                    });
                  }
                }}
                aria-label="Pilih Kota atau Kabupaten"
                className="pl-9 pr-8 py-2 rounded-xl text-xs font-medium bg-[#FAF7F2] text-[#2C241E] border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
              >
                <option value="">-- Pilih Kota / Kabupaten --</option>
                {selectedCity === 'gps_current' && detectedRegionLabel && (
                  <option value="gps_current">
                    Lokasi Saya ({detectedRegionLabel})
                  </option>
                )}
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
                <option value="all">Semua Kota / Kabupaten</option>
              </select>
            </div>

            {hasActiveView && (
              <>
                <button
                  type="button"
                  onClick={() => setOnlyBpjs(!onlyBpjs)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    onlyBpjs
                      ? 'bg-[#B64918] text-white border-[#B64918]'
                      : 'bg-[#FAF7F2] text-[#4A4138] border-[#DED5C3] hover:border-[#B64918]'
                  }`}
                >
                  Menerima BPJS
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyEmergency(!onlyEmergency)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    onlyEmergency
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'bg-[#FAF7F2] text-[#4A4138] border-[#DED5C3] hover:border-[#DC2626]'
                  }`}
                >
                  Layanan Darurat
                </button>
              </>
            )}
          </div>
        </div>

        {locationError && (
          <p className="mb-4 rounded-xl bg-[#FCEAE6] px-4 py-2.5 text-xs text-[#9E3223]">
            {locationError}
          </p>
        )}

        {/* 3. STATE PILIH LOKASI / FAVORIT KOSONG / GRID CARD KLINIK */}
        {!hasActiveView ? (
          <div className="p-10 md:p-14 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E7DEC8] text-[#B64918]">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-2xl text-[#2C241E]">
              Pilih Lokasimu Terlebih Dahulu
            </h3>
            <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto leading-relaxed">
              Silakan pilih Kota/Kabupaten atau deteksi lokasimu saat ini agar
              kami dapat menampilkan layanan klinik kesehatan mental yang ada di
              sekitarmu.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={locating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B64918] hover:bg-[#9A3C12] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locating ? 'Mendeteksi Lokasi...' : 'Deteksi Lokasi Saya'}
              </button>
            </div>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-72 rounded-2xl bg-[#EFEAE0] animate-pulse"
              />
            ))}
          </div>
        ) : filteredClinics.length === 0 ? (
          <div className="p-10 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
            <p className="font-serif text-xl text-[#2C241E]">
              {showFavoritesOnly
                ? 'Belum ada klinik yang disimpan ke favorit'
                : hasActiveSearch
                ? `Klinik dengan kata kunci "${searchQuery.trim()}" tidak ditemukan`
                : selectedCity === 'gps_current' && detectedRegionLabel
                ? `Belum ada data klinik untuk wilayah ${detectedRegionLabel}`
                : 'Belum ada data klinik di wilayah yang dipilih'}
            </p>
            <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto">
              {showFavoritesOnly
                ? 'Klik ikon hati pada kartu klinik atau tombol "Simpan ke favorit" di halaman detail klinik untuk menyimpannya di sini.'
                : hasActiveSearch
                ? 'Coba periksa ejaan kata kunci atau tampilkan semua klinik yang tersedia.'
                : 'Saat ini layanan klinik pada database kami belum mencakup area tersebut. Kamu bisa memilih Kota/Kabupaten lain yang tersedia di daftar pilihan.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowFavoritesOnly(false);
                setSearchQuery('');
                setIsSearchOpen(false);
                setSelectedCity('all');
                setUserCoords(null);
                setDetectedRegionLabel(null);
                saveSessionLocation({
                  selectedCity: 'all',
                  userCoords: null,
                  detectedRegionLabel: null,
                });
                setOnlyBpjs(false);
                setOnlyEmergency(false);
              }}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2C241E] text-white text-xs font-medium hover:bg-[#49372C] cursor-pointer"
            >
              Lihat Semua Kota / Kabupaten Tersedia
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredClinics.map((clinic) => (
              <ClinicCard
                key={clinic.id}
                clinic={clinic}
                isFavorited={favoriteIds.includes(clinic.id)}
                onToggleFavorite={handleToggleFavorite}
                onSelect={handleOpenClinicDetail}
              />
            ))}
          </div>
        )}

        {/* 4. MODAL KONTAK DARURAT KRISIS */}
        {showEmergencyModal && (
          <div
            onClick={() => setShowEmergencyModal(false)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl max-w-md w-full p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-rose-100 text-rose-700">
                  Bantuan Krisis 24 Jam
                </span>
                <button
                  type="button"
                  onClick={() => setShowEmergencyModal(false)}
                  className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <h3 className="font-serif text-2xl text-[#2C241E] mt-3">
                Kamu Tidak Sendirian
              </h3>
              <p className="text-xs text-[#5C534A] mt-1.5 leading-relaxed">
                Jika kamu atau orang terdekat sedang berada dalam kondisi darurat
                emosional atau berisiko menyakiti diri sendiri, segera hubungi
                layanan bantuan profesional berikut:
              </p>
              <div className="mt-4 space-y-2.5">
                <a
                  href="tel:119"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-[#DC2626] text-white font-medium text-sm"
                >
                  <span>Layanan Darurat Kemenkes (119 ext 8)</span>
                  <PhoneCall className="w-4 h-4" />
                </a>
                <a
                  href="tel:0246722565"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F4EFE6] border border-[#E5DEC9] text-[#2C241E] font-medium text-sm"
                >
                  <span>IGD RSJD Dr. Amino Semarang</span>
                  <PhoneCall className="w-4 h-4 text-[#B64918]" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}