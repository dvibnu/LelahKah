'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Heart, MapPin, Navigation, Search, X } from 'lucide-react';
import { getActiveQuietPlaces } from '@/lib/queries/tempattenang';
import { QuietPlaceCard, QuietPlaceItem } from '@/components/tempattenangcard';
import { ChecklistFilterPopup } from '@/components/checklist-filter-popup';

const QuietPlacesMap = dynamic(() => import('@/components/QuietPlacesMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[380px] rounded-2xl border border-[#DED5C3] bg-[#EAE4D7] animate-pulse" />
  ),
});

const FAVORITE_QUIET_PLACES_KEY = 'lelahkah_favorite_quiet_places';
const SESSION_QUIET_LOCATION_KEY = 'lelahkah_quiet_session_location';
const GPS_LOCATION_FILTER = '__gps_current__';
const MAX_NEARBY_KM = 25;

const NOISE_FILTER_OPTIONS = [
  { value: 'very_low', label: 'Sangat Hening' },
  { value: 'low', label: 'Tenang' },
  { value: 'moderate', label: 'Sedang' },
];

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

function extractCityOrRegency(place: QuietPlaceItem): string {
  const rawRecord = place as unknown as Record<string, unknown>;
  if (typeof rawRecord.city === 'string' && rawRecord.city.trim()) {
    return normalizeCityName(rawRecord.city);
  }
  if (typeof rawRecord.regency === 'string' && rawRecord.regency.trim()) {
    return normalizeCityName(rawRecord.regency);
  }

  const address = place.address || '';
  const match = address.match(/\b(Kota|Kabupaten|Kab\.?)\s+[A-Za-z\s]+/i);
  if (match) {
    return normalizeCityName(match[0].split(',')[0]);
  }

  if (/semarang/i.test(address) || /semarang/i.test(place.district || '')) {
    return 'Semarang';
  }
  if (/magelang/i.test(address) || /magelang/i.test(place.district || '')) {
    return 'Magelang';
  }

  return normalizeCityName(place.district || 'Lainnya');
}

function formatGeolocationError(err: GeolocationPositionError): string {
  if (err.code === err.PERMISSION_DENIED) {
    return 'Izin akses lokasi diblokir oleh browser. Klik ikon gembok/pengaturan di sebelah kiri URL browser lalu pilih "Izinkan Lokasi", atau pilih Kota/Kabupaten secara manual.';
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return 'Sinyal lokasi perangkat tidak tersedia. Pastikan Location Services di Windows/HP aktif, atau pilih Kota/Kabupaten secara manual.';
  }
  if (err.code === err.TIMEOUT) {
    return 'Waktu deteksi lokasi habis. Coba klik "Deteksi Lokasi Saya" sekali lagi atau pilih Kota/Kabupaten secara manual.';
  }
  return 'Gagal mendeteksi lokasi. Silakan pilih Kota/Kabupaten secara manual pada menu pilihan.';
}

export default function TempatTenangContent() {
  const router = useRouter();
  const [places, setPlaces] = useState<QuietPlaceItem[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [showAllLocations, setShowAllLocations] = useState<boolean>(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedNoiseLevels, setSelectedNoiseLevels] = useState<string[]>([]);
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [detectedRegionLabel, setDetectedRegionLabel] = useState<string | null>(
    null
  );
  const [locating, setLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  const watchIdRef = useRef<number | null>(null);
  const selectedLocationsRef = useRef<string[]>([]);
  const showAllLocationsRef = useRef<boolean>(false);
  const detectedRegionRef = useRef<string | null>(null);

  useEffect(() => {
    selectedLocationsRef.current = selectedLocations;
    showAllLocationsRef.current = showAllLocations;
    detectedRegionRef.current = detectedRegionLabel;
  }, [selectedLocations, showAllLocations, detectedRegionLabel]);

  const saveSessionLocation = (payload: SavedSessionLocation) => {
    try {
      sessionStorage.setItem(
        SESSION_QUIET_LOCATION_KEY,
        JSON.stringify(payload)
      );
    } catch {
      // Abaikan jika sessionStorage dibatasi browser
    }
  };

  // Mulai pemantauan GPS live agar titik berdiri user terus ter-update di peta
  const startLivePositionWatch = () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      watchIdRef.current !== null
    ) {
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const liveCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserCoords(liveCoords);
        saveSessionLocation({
          selectedLocations: selectedLocationsRef.current,
          showAllLocations: showAllLocationsRef.current,
          userCoords: liveCoords,
          detectedRegionLabel: detectedRegionRef.current,
        });
      },
      () => {
        // Abaikan error pasif watchPosition
      },
      { enableHighAccuracy: false, maximumAge: 10000, timeout: 15000 }
    );
  };

  useEffect(() => {
    async function loadPlaces() {
      try {
        const data = await getActiveQuietPlaces();
        setPlaces((data as unknown as QuietPlaceItem[]) || []);
      } catch (err) {
        console.error('Gagal memuat data tempat tenang:', err);
      } finally {
        setLoading(false);
      }
    }

    const restoreSessionLocation = () => {
      try {
        const raw = sessionStorage.getItem(SESSION_QUIET_LOCATION_KEY);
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

        const restoredShowAll =
          Boolean(parsed.showAllLocations) || parsed.selectedCity === 'all';

        setSelectedLocations(restoredLocations);
        selectedLocationsRef.current = restoredLocations;
        setShowAllLocations(restoredShowAll);
        showAllLocationsRef.current = restoredShowAll;

        if (parsed.detectedRegionLabel) {
          setDetectedRegionLabel(parsed.detectedRegionLabel);
          detectedRegionRef.current = parsed.detectedRegionLabel;
        }
        if (parsed.userCoords) {
          setUserCoords(parsed.userCoords);
          startLivePositionWatch();
        }
      } catch {
        // Abaikan jika JSON rusak
      }
    };

    const syncFavorites = () => {
      try {
        const saved = localStorage.getItem(FAVORITE_QUIET_PLACES_KEY);
        const list: string[] = saved ? JSON.parse(saved) : [];
        setFavoriteIds(Array.isArray(list) ? list : []);
      } catch {
        setFavoriteIds([]);
      }
    };

    restoreSessionLocation();
    loadPlaces();
    syncFavorites();

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (status.state === 'granted') {
            startLivePositionWatch();
          }
        })
        .catch(() => {});
    }

    window.addEventListener('focus', syncFavorites);
    window.addEventListener('storage', syncFavorites);
    return () => {
      window.removeEventListener('focus', syncFavorites);
      window.removeEventListener('storage', syncFavorites);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  const handleToggleFavorite = (locationId: string) => {
    setFavoriteIds((prev) => {
      const updated = prev.includes(locationId)
        ? prev.filter((id) => id !== locationId)
        : [...prev, locationId];
      try {
        localStorage.setItem(
          FAVORITE_QUIET_PLACES_KEY,
          JSON.stringify(updated)
        );
      } catch {
        // Abaikan jika storage penuh
      }
      return updated;
    });
  };

  const cities = useMemo(() => {
    const map = new Map<string, string>();
    places.forEach((p) => {
      const city = extractCityOrRegency(p);
      if (city) {
        const key = city.toLowerCase();
        if (!map.has(key)) {
          map.set(key, city);
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [places]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    places.forEach((p) => {
      const category = p.quiet_places?.place_category;
      if (category) unique.add(category);
    });
    return Array.from(unique).sort();
  }, [places]);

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

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ value: category, label: category })),
    [categories]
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
        startLivePositionWatch();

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
              label = normalizeCityName(region);
            }
          }
        } catch {
          // Abaikan jika reverse geocoding gagal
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
      (err) => {
        setLocationError(formatGeolocationError(err));
        setSelectedLocations((prev) =>
          prev.filter((value) => value !== GPS_LOCATION_FILTER)
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
    );
  };

  const handleLocateUserPinOnly = () => {
    if (!navigator.geolocation) {
      setLocationError('Browser kamu tidak mendukung deteksi lokasi GPS.');
      return;
    }

    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserCoords(coords);
        startLivePositionWatch();
        saveSessionLocation({
          selectedLocations,
          showAllLocations,
          userCoords: coords,
          detectedRegionLabel,
        });
      },
      (err) => {
        setLocationError(formatGeolocationError(err));
      },
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 15000 }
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
    setDetectedRegionLabel(null);
    saveSessionLocation({
      selectedLocations: nextLocations,
      showAllLocations: false,
      userCoords,
      detectedRegionLabel: null,
    });
  };

  const resetQuietFilters = () => {
    setSelectedLocations([]);
    setSelectedCategories([]);
    setSelectedNoiseLevels([]);
    setShowAllLocations(true);
    setDetectedRegionLabel(null);
    saveSessionLocation({
      selectedLocations: [],
      showAllLocations: true,
      userCoords,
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
    selectedCategories.length > 0 || selectedNoiseLevels.length > 0;
  const hasActiveView =
    showFavoritesOnly ||
    selectedLocations.length > 0 ||
    showAllLocations ||
    hasActiveSearch ||
    hasNonLocationFilters;

  const filteredPlaces = useMemo(() => {
    if (!hasActiveView) return [];

    const matchesSearchQuery = (p: QuietPlaceItem) => {
      if (!trimmedQuery) return true;

      const searchableText = [
        p.name,
        p.address,
        p.district,
        extractCityOrRegency(p),
        p.quiet_places?.place_category,
        p.quiet_places?.noise_level,
        p.quiet_places?.ambiance,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchableText.includes(trimmedQuery);
    };

    const matchesPlaceFilters = (p: QuietPlaceItem) => {
      if (!matchesSearchQuery(p)) return false;

      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(p.quiet_places?.place_category || '')
      ) {
        return false;
      }

      if (
        selectedNoiseLevels.length > 0 &&
        !selectedNoiseLevels.includes(p.quiet_places?.noise_level || '')
      ) {
        return false;
      }

      return true;
    };

    if (showFavoritesOnly) {
      return places.filter(
        (p) => favoriteIds.includes(p.id) && matchesPlaceFilters(p)
      );
    }

    if (isGpsLocationActive) {
      if (!userCoords) return [];
      return places
        .filter((p) => {
          if (!p.lat || !p.lng) return false;
          const dist = getDistanceKm(
            userCoords.lat,
            userCoords.lng,
            p.lat,
            p.lng
          );
          if (dist > MAX_NEARBY_KM) return false;
          return matchesPlaceFilters(p);
        })
        .sort(
          (a, b) =>
            getDistanceKm(userCoords.lat, userCoords.lng, a.lat!, a.lng!) -
            getDistanceKm(userCoords.lat, userCoords.lng, b.lat!, b.lng!)
        );
    }

    return places.filter((p) => {
      if (
        manualSelectedCities.length > 0 &&
        !manualSelectedCities
          .map((c) => c.toLowerCase())
          .includes(extractCityOrRegency(p).toLowerCase())
      ) {
        return false;
      }
      return matchesPlaceFilters(p);
    });
  }, [
    places,
    hasActiveView,
    showFavoritesOnly,
    favoriteIds,
    isGpsLocationActive,
    manualSelectedCities,
    userCoords,
    trimmedQuery,
    selectedCategories,
    selectedNoiseLevels,
  ]);

  const quietFilterCount =
    selectedLocations.length +
    selectedCategories.length +
    selectedNoiseLevels.length;

  const handleOpenPlaceDetail = (place: QuietPlaceItem) => {
    if (userCoords) {
      router.push(
        `/tempattenang/${place.id}?lat=${userCoords.lat}&lng=${userCoords.lng}`
      );
    } else {
      router.push(`/tempattenang/${place.id}`);
    }
  };

  return (
    <section className="mx-auto w-full max-w-[1440px] px-6 md:px-12 lg:px-16 py-5">
      {/* Bagian Peta Interaktif & Bar Kontrol Pencarian / Lokasi */}
      <div className="mb-8">
        <QuietPlacesMap
          places={filteredPlaces}
          userCoords={userCoords}
          onSelectPlace={handleOpenPlaceDetail}
          onRequestLocate={handleLocateUserPinOnly}
        />

        <div className="mt-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl text-[#2C241E]">
              Peta <span className="text-[#B64918]">Tempat Tenang</span>
            </h1>
            <p className="text-sm text-[#5C534A] mt-1">
              {showFavoritesOnly
                ? `Menampilkan ${filteredPlaces.length} tempat tenang yang kamu simpan ke favorit.`
                : hasActiveSearch
                ? `Menampilkan ${filteredPlaces.length} hasil pencarian untuk "${searchQuery.trim()}"`
                : isGpsLocationActive
                ? detectedRegionLabel
                  ? `Menampilkan rekomendasi tempat tenang di sekitar ${detectedRegionLabel}`
                  : 'Menampilkan rekomendasi tempat tenang di sekitar lokasimu.'
                : manualSelectedCities.length === 1
                ? `Menampilkan rekomendasi tempat tenang di ${manualSelectedCities[0]}`
                : manualSelectedCities.length > 1
                ? `Menampilkan rekomendasi tempat tenang di ${manualSelectedCities.length} lokasi pilihan`
                : showAllLocations
                ? 'Menampilkan semua rekomendasi tempat tenang yang tersedia.'
                : hasNonLocationFilters
                ? `Menampilkan ${filteredPlaces.length} tempat tenang sesuai filter yang dipilih.`
                : 'Pilih lokasi melalui tombol Filter atau deteksi lokasimu saat ini untuk menemukan ruang tenang di sekitarmu.'}
            </p>
          </div>

          <div className="flex w-full flex-col items-stretch gap-2.5 lg:inline-flex lg:w-auto lg:self-end lg:max-w-full">
            <div className="flex items-center justify-end gap-2.5">
              {/* Tombol Menu Favorit */}
              <button
                type="button"
                onClick={() => setShowFavoritesOnly((prev) => !prev)}
                className={`inline-flex flex-1 sm:flex-none sm:w-40 items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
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
                label="Filter Tempat Tenang"
                activeCount={quietFilterCount}
                onReset={resetQuietFilters}
                className="flex-1 sm:flex-none"
                groups={[
                  {
                    key: 'location',
                    label: 'Lokasi',
                    options: locationOptions,
                    selected: selectedLocations,
                    onChange: handleLocationFilterChange,
                  },
                  {
                    key: 'category',
                    label: 'Jenis Tempat Tenang',
                    options: categoryOptions,
                    selected: selectedCategories,
                    onChange: setSelectedCategories,
                  },
                  {
                    key: 'noise',
                    label: 'Tingkat Kebisingan',
                    options: NOISE_FILTER_OPTIONS,
                    selected: selectedNoiseLevels,
                    onChange: setSelectedNoiseLevels,
                  },
                ]}
              />
            </div>

            {/* Kotak Pencarian (Search) */}
            <div className="relative flex w-full min-w-0 items-center rounded-xl bg-[#FAF7F2] border border-[#DED5C3] focus-within:border-[#B64918] px-3.5 py-2 transition-colors">
              <Search className="w-3.5 h-3.5 text-[#B64918] shrink-0 mr-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tempat, kategori, atau kota..."
                aria-label="Cari tempat tenang"
                className="w-full min-w-0 bg-transparent text-xs font-medium text-[#2C241E] placeholder:text-[#8A7E72] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="ml-1 p-0.5 rounded-full text-[#7A6F64] hover:text-[#2C241E] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {locationError && (
          <p className="mt-4 rounded-xl bg-[#FCEAE6] px-4 py-2.5 text-xs text-[#9E3223]">
            {locationError}
          </p>
        )}
      </div>

      {/* Langsung Daftar Card Tempat Tenang (tanpa heading "Rekomendasi") */}
      {!hasActiveView ? (
        <div className="p-10 md:p-14 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E7DEC8] text-[#B64918]">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-2xl text-[#2C241E]">
            Pilih Lokasimu Terlebih Dahulu
          </h3>
          <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto leading-relaxed">
            Silakan pilih Kota/Kabupaten, cari tempat secara langsung, atau
            deteksi lokasimu saat ini untuk melihat ruang tenang di sekitarmu.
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
      ) : filteredPlaces.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
          <p className="font-serif text-xl text-[#2C241E]">
            {showFavoritesOnly
              ? 'Belum ada tempat tenang yang disimpan ke favorit'
              : hasActiveSearch
              ? `Tempat tenang dengan kata kunci "${searchQuery.trim()}" tidak ditemukan`
              : isGpsLocationActive && detectedRegionLabel
              ? `Belum ada data tempat tenang untuk wilayah ${detectedRegionLabel}`
              : hasNonLocationFilters
              ? 'Belum ada tempat tenang yang sesuai dengan filter yang dipilih'
              : 'Belum ada data tempat tenang di wilayah yang dipilih'}
          </p>
          <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto">
            {showFavoritesOnly
              ? 'Klik ikon hati pada kartu tempat tenang atau tombol "Simpan ke favorit" di halaman detail untuk menyimpannya di sini.'
              : hasActiveSearch
              ? 'Coba periksa ejaan kata kunci atau tampilkan semua tempat tenang yang tersedia.'
              : hasNonLocationFilters
              ? 'Coba ubah atau reset pilihan filter untuk melihat tempat tenang lainnya.'
              : 'Saat ini rekomendasi tempat tenang pada database kami belum mencakup area tersebut. Kamu bisa memilih Kota/Kabupaten lain yang tersedia.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setShowFavoritesOnly(false);
              setSearchQuery('');
              setSelectedLocations([]);
              setShowAllLocations(true);
              setSelectedCategories([]);
              setSelectedNoiseLevels([]);
              setDetectedRegionLabel(null);
              saveSessionLocation({
                selectedLocations: [],
                showAllLocations: true,
                userCoords,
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
          {filteredPlaces.map((place) => (
            <QuietPlaceCard
              key={place.id}
              place={place}
              isFavorited={favoriteIds.includes(place.id)}
              onToggleFavorite={handleToggleFavorite}
              onSelect={handleOpenPlaceDetail}
            />
          ))}
        </div>
      )}
    </section>
  );
}