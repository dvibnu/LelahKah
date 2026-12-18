'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  PhoneCall,
  X,
  MapPin,
  Heart,
  Navigation,
} from 'lucide-react';
import { getActiveClinics } from '@/lib/queries/klinik';
import { ClinicCard, ClinicItem } from '@/components/klinikcard';
import CrisisResourcesModal from '@/components/crisis-resources';
import Navbar from '@/components/navbar';
import { ChecklistFilterPopup } from '@/components/checklist-filter-popup';

const FAVORITE_CLINICS_KEY = 'lelahkah_favorite_clinics';
const SESSION_LOCATION_KEY = 'lelahkah_clinic_session_location';
const GPS_LOCATION_FILTER = '__gps_current__';
const MAX_NEARBY_KM = 25;

interface SavedSessionLocation {
  selectedLocations: string[];
  showAllLocations: boolean;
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

function normalizeCityName(raw: string): string {
  return raw
    .replace(/^(kota|kabupaten|kab\.?)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCityOrRegency(clinic: ClinicItem): string {
  const rawRecord = clinic as unknown as Record<string, unknown>;
  if (typeof rawRecord.city === 'string' && rawRecord.city.trim()) {
    return normalizeCityName(rawRecord.city);
  }
  if (typeof rawRecord.regency === 'string' && rawRecord.regency.trim()) {
    return normalizeCityName(rawRecord.regency);
  }

  const address = clinic.address || '';
  const match = address.match(/\b(Kota|Kabupaten|Kab\.?)\s+[A-Za-z\s]+/i);
  if (match) {
    return normalizeCityName(match[0].split(',')[0]);
  }

  if (/semarang/i.test(address) || /semarang/i.test(clinic.district || '')) {
    return 'Semarang';
  }
  if (/magelang/i.test(address) || /magelang/i.test(clinic.district || '')) {
    return 'Magelang';
  }

  return normalizeCityName(clinic.district || 'Lainnya');
}

export default function KlinikPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSearchParam = searchParams.get('search')?.trim() || '';
  const [clinics, setClinics] = useState<ClinicItem[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [showAllLocations, setShowAllLocations] = useState<boolean>(false);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedFacilityTypes, setSelectedFacilityTypes] = useState<string[]>(
    []
  );
  const [selectedAttributes, setSelectedAttributes] = useState<string[]>([]);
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

  const [prevSearchParam, setPrevSearchParam] =
    useState<string>(initialSearchParam);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(
    Boolean(initialSearchParam)
  );
  const [searchQuery, setSearchQuery] = useState<string>(initialSearchParam);
  const searchInputRef = useRef<HTMLInputElement>(null);

  if (initialSearchParam !== prevSearchParam) {
    setPrevSearchParam(initialSearchParam);
    if (initialSearchParam) {
      setSearchQuery(initialSearchParam);
      setIsSearchOpen(true);
    }
  }

  const [showEmergencyModal, setShowEmergencyModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const listSectionRef = useRef<HTMLDivElement>(null);

  const saveSessionLocation = (payload: SavedSessionLocation) => {
    try {
      const hasPersistedLocation =
        payload.selectedLocations.length > 0 ||
        payload.showAllLocations ||
        Boolean(payload.userCoords);
      if (!hasPersistedLocation) {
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
        const parsed = JSON.parse(raw) as Partial<SavedSessionLocation> & {
          selectedCity?: string;
        };

        let restoredLocations: string[] = [];
        if (Array.isArray(parsed.selectedLocations)) {
          restoredLocations = parsed.selectedLocations.filter(
            (value): value is string => typeof value === 'string'
          );
        } else if (
          typeof parsed.selectedCity === 'string' &&
          parsed.selectedCity &&
          parsed.selectedCity !== 'all' &&
          parsed.selectedCity !== 'gps_current'
        ) {
          restoredLocations = [parsed.selectedCity];
        } else if (
          parsed.selectedCity === 'gps_current' &&
          parsed.userCoords
        ) {
          restoredLocations = [GPS_LOCATION_FILTER];
        }

        setSelectedLocations(restoredLocations);
        setShowAllLocations(
          Boolean(parsed.showAllLocations) || parsed.selectedCity === 'all'
        );
        if (parsed.userCoords) {
          setUserCoords(parsed.userCoords);
        }
        if (parsed.detectedRegionLabel) {
          setDetectedRegionLabel(parsed.detectedRegionLabel);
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
    const map = new Map<string, string>();
    clinics.forEach((c) => {
      const city = extractCityOrRegency(c);
      if (city) {
        const key = city.toLowerCase();
        if (!map.has(key)) {
          map.set(key, city);
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [clinics]);

  const serviceOptions = useMemo(() => {
    const map = new Map<string, string>();
    clinics.forEach((clinic) => {
      (clinic.clinics?.clinic_service_offerings || []).forEach((offering) => {
        if (offering.is_active && offering.service_catalog?.id) {
          map.set(offering.service_catalog.id, offering.service_catalog.name);
        }
      });
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [clinics]);

  const facilityTypeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          clinics
            .map((c) => c.clinics?.facility_type)
            .filter((type): type is string => Boolean(type))
        )
      )
        .sort()
        .map((type) => ({ value: type, label: type })),
    [clinics]
  );

  const locationOptions = useMemo(
    () => [
      {
        value: GPS_LOCATION_FILTER,
        label: detectedRegionLabel
          ? `Lokasi Saya (${detectedRegionLabel})`
          : 'Lokasi Saya (GPS)',
      },
      ...cities.map((city) => ({ value: city, label: city })),
    ],
    [cities, detectedRegionLabel]
  );

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Browser kamu tidak mendukung deteksi lokasi GPS.');
      setSelectedLocations((prev) =>
        prev.filter((value) => value !== GPS_LOCATION_FILTER)
      );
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
        setShowAllLocations(false);
        setDetectedRegionLabel(label);
        setSelectedLocations([GPS_LOCATION_FILTER]);
        saveSessionLocation({
          selectedLocations: [GPS_LOCATION_FILTER],
          showAllLocations: false,
          userCoords: coords,
          detectedRegionLabel: label,
        });
        setLocating(false);
      },
      () => {
        setLocationError(
          'Izin akses lokasi ditolak oleh browser. Silakan pilih Kota/Kabupaten secara manual pada menu pilihan.'
        );
        setSelectedLocations((prev) =>
          prev.filter((value) => value !== GPS_LOCATION_FILTER)
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleLocationFilterChange = (values: string[]) => {
    const hadGps = selectedLocations.includes(GPS_LOCATION_FILTER);
    const wantsGps = values.includes(GPS_LOCATION_FILTER);

    let nextLocations = values;
    if (wantsGps && !hadGps) {
      nextLocations = [GPS_LOCATION_FILTER];
    } else if (wantsGps && hadGps && values.length > 1) {
      nextLocations = values.filter((value) => value !== GPS_LOCATION_FILTER);
    }

    setShowFavoritesOnly(false);
    setShowAllLocations(false);

    if (nextLocations.includes(GPS_LOCATION_FILTER)) {
      setSelectedLocations(nextLocations);
      if (!hadGps) {
        handleDetectLocation();
      }
      return;
    }

    setSelectedLocations(nextLocations);
    setUserCoords(null);
    setDetectedRegionLabel(null);
    saveSessionLocation({
      selectedLocations: nextLocations,
      showAllLocations: false,
      userCoords: null,
      detectedRegionLabel: null,
    });
  };

  const resetClinicFilters = () => {
    setSelectedLocations([]);
    setSelectedServices([]);
    setSelectedFacilityTypes([]);
    setSelectedAttributes([]);
    setShowAllLocations(true);
    setUserCoords(null);
    setDetectedRegionLabel(null);
    saveSessionLocation({
      selectedLocations: [],
      showAllLocations: true,
      userCoords: null,
      detectedRegionLabel: null,
    });
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const hasActiveSearch = trimmedQuery.length > 0;

  const manualSelectedCities = selectedLocations.filter(
    (value) => value !== GPS_LOCATION_FILTER
  );
  const isGpsLocationActive = selectedLocations.includes(GPS_LOCATION_FILTER);
  const hasNonLocationFilters =
    selectedServices.length > 0 ||
    selectedFacilityTypes.length > 0 ||
    selectedAttributes.length > 0;
  const hasActiveView =
    showFavoritesOnly ||
    selectedLocations.length > 0 ||
    showAllLocations ||
    hasActiveSearch ||
    hasNonLocationFilters;

  const filteredClinics = useMemo(() => {
    if (!hasActiveView) return [];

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

    const matchesClinicFilters = (c: ClinicItem) => {
      if (!matchesSearchQuery(c)) return false;

      if (selectedServices.length > 0) {
        const offeredServiceIds = (c.clinics?.clinic_service_offerings || [])
          .filter((offering) => offering.is_active)
          .map((offering) => offering.service_catalog?.id)
          .filter((id): id is string => Boolean(id));

        if (!offeredServiceIds.some((id) => selectedServices.includes(id))) {
          return false;
        }
      }

      if (
        selectedFacilityTypes.length > 0 &&
        !selectedFacilityTypes.includes(c.clinics?.facility_type || '')
      ) {
        return false;
      }

      if (selectedAttributes.length > 0) {
        const matchesAttribute = selectedAttributes.some((attribute) => {
          if (attribute === 'bpjs') return Boolean(c.clinics?.bpjs_accepted);
          if (attribute === 'emergency')
            return Boolean(c.clinics?.emergency_available);
          return false;
        });
        if (!matchesAttribute) return false;
      }

      return true;
    };

    // Mode Favorit
    if (showFavoritesOnly) {
      return clinics.filter(
        (c) => favoriteIds.includes(c.id) && matchesClinicFilters(c)
      );
    }

    // Mode GPS: hanya tampilkan klinik dalam radius 25 km dari titik user
    if (isGpsLocationActive) {
      if (!userCoords) return [];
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
          return matchesClinicFilters(c);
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
        manualSelectedCities.length > 0 &&
        !manualSelectedCities
          .map((c) => c.toLowerCase())
          .includes(extractCityOrRegency(c).toLowerCase())
      ) {
        return false;
      }
      return matchesClinicFilters(c);
    });
  }, [
    clinics,
    hasActiveView,
    showFavoritesOnly,
    favoriteIds,
    isGpsLocationActive,
    manualSelectedCities,
    userCoords,
    trimmedQuery,
    selectedServices,
    selectedFacilityTypes,
    selectedAttributes,
  ]);

  const clinicFilterCount =
    selectedLocations.length +
    selectedServices.length +
    selectedFacilityTypes.length +
    selectedAttributes.length;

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
                : isGpsLocationActive
                ? detectedRegionLabel
                  ? `Menampilkan layanan klinik di sekitar ${detectedRegionLabel}`
                  : 'Menampilkan layanan klinik di sekitar lokasimu.'
                : manualSelectedCities.length === 1
                ? `Menampilkan layanan klinik di ${manualSelectedCities[0]}`
                : manualSelectedCities.length > 1
                ? `Menampilkan layanan klinik di ${manualSelectedCities.length} lokasi pilihan`
                : showAllLocations
                ? 'Menampilkan semua layanan klinik yang tersedia.'
                : hasNonLocationFilters
                ? `Menampilkan ${filteredClinics.length} klinik sesuai filter yang dipilih.`
                : 'Pilih lokasi melalui tombol Filter atau deteksi lokasimu saat ini untuk mencari layanan di sekitarmu.'}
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

            <ChecklistFilterPopup
              label="Filter Klinik"
              activeCount={clinicFilterCount}
              onReset={resetClinicFilters}
              groups={[
                {
                  key: 'location',
                  label: 'Lokasi',
                  options: locationOptions,
                  selected: selectedLocations,
                  onChange: handleLocationFilterChange,
                },
                {
                  key: 'service',
                  label: 'Jenis Layanan',
                  options: serviceOptions,
                  selected: selectedServices,
                  onChange: setSelectedServices,
                  emptyLabel: 'Belum ada data layanan',
                },
                {
                  key: 'facility',
                  label: 'Jenis Fasilitas',
                  options: facilityTypeOptions,
                  selected: selectedFacilityTypes,
                  onChange: setSelectedFacilityTypes,
                },
                {
                  key: 'attribute',
                  label: 'Atribut Layanan',
                  options: [
                    { value: 'bpjs', label: 'Menerima BPJS' },
                    { value: 'emergency', label: 'Layanan Darurat / IGD' },
                  ],
                  selected: selectedAttributes,
                  onChange: setSelectedAttributes,
                },
              ]}
            />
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
        ) : loading || locating ? (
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
                : isGpsLocationActive && detectedRegionLabel
                ? `Belum ada data klinik untuk wilayah ${detectedRegionLabel}`
                : hasNonLocationFilters
                ? 'Belum ada klinik yang sesuai dengan filter yang dipilih'
                : 'Belum ada data klinik di wilayah yang dipilih'}
            </p>
            <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto">
              {showFavoritesOnly
                ? 'Klik ikon hati pada kartu klinik atau tombol "Simpan ke favorit" di halaman detail klinik untuk menyimpannya di sini.'
                : hasActiveSearch
                ? 'Coba periksa ejaan kata kunci atau tampilkan semua klinik yang tersedia.'
                : hasNonLocationFilters
                ? 'Coba ubah atau reset pilihan filter untuk melihat klinik lainnya.'
                : 'Saat ini layanan klinik pada database kami belum mencakup area tersebut. Kamu bisa memilih Kota/Kabupaten lain yang tersedia di daftar pilihan.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowFavoritesOnly(false);
                setSearchQuery('');
                setIsSearchOpen(false);
                setSelectedLocations([]);
                setShowAllLocations(true);
                setSelectedServices([]);
                setSelectedFacilityTypes([]);
                setSelectedAttributes([]);
                setUserCoords(null);
                setDetectedRegionLabel(null);
                saveSessionLocation({
                  selectedLocations: [],
                  showAllLocations: true,
                  userCoords: null,
                  detectedRegionLabel: null,
                });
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
        <CrisisResourcesModal
          open={showEmergencyModal}
          onClose={() => setShowEmergencyModal(false)}
        />
      </div>
    </>
  );
}