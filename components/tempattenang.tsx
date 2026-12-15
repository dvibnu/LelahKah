'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Filter, MapPin, Navigation } from 'lucide-react';
import { getActiveQuietPlaces } from '@/lib/queries/tempattenang';
import { QuietPlaceCard, QuietPlaceItem } from '@/components/tempattenangcard';

const MAX_NEARBY_KM = 25;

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

function extractCityOrRegency(place: QuietPlaceItem): string {
  const rawRecord = place as unknown as Record<string, unknown>;
  if (typeof rawRecord.city === 'string' && rawRecord.city.trim()) {
    return rawRecord.city.trim();
  }
  if (typeof rawRecord.regency === 'string' && rawRecord.regency.trim()) {
    return rawRecord.regency.trim();
  }

  const address = place.address || '';
  const match = address.match(/\b(Kota|Kabupaten|Kab\.?)\s+[A-Za-z\s]+/i);
  if (match) {
    return match[0]
      .split(',')[0]
      .replace(/^Kab\.?\s+/i, 'Kabupaten ')
      .trim();
  }

  if (/semarang/i.test(address) || /semarang/i.test(place.district || '')) {
    return 'Kota Semarang';
  }
  if (/magelang/i.test(address) || /magelang/i.test(place.district || '')) {
    return 'Kota Magelang';
  }

  return place.district || 'Lainnya';
}

export default function TempatTenangContent() {
  const [places, setPlaces] = useState<QuietPlaceItem[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<QuietPlaceItem | null>(
    null
  );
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
  const [loading, setLoading] = useState(true);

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
    loadPlaces();
  }, []);

  const cities = useMemo(() => {
    const unique = new Set<string>();
    places.forEach((p) => {
      const city = extractCityOrRegency(p);
      if (city) unique.add(city);
    });
    return Array.from(unique).sort();
  }, [places]);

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
        setUserCoords({ lat, lng });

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
          // Abaikan jika reverse geocoding gagal
        }

        setDetectedRegionLabel(label);
        setSelectedCity('gps_current');
        setSelectedPlace(null);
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

  const hasChosenLocation = selectedCity !== '';

  const filteredPlaces = useMemo(() => {
    if (!hasChosenLocation) return [];

    if (selectedCity === 'gps_current' && userCoords) {
      return places
        .filter((p) => {
          if (!p.lat || !p.lng) return false;
          const dist = getDistanceKm(
            userCoords.lat,
            userCoords.lng,
            p.lat,
            p.lng
          );
          return dist <= MAX_NEARBY_KM;
        })
        .sort(
          (a, b) =>
            getDistanceKm(userCoords.lat, userCoords.lng, a.lat!, a.lng!) -
            getDistanceKm(userCoords.lat, userCoords.lng, b.lat!, b.lng!)
        );
    }

    return places.filter((p) => {
      if (selectedCity !== 'all' && extractCityOrRegency(p) !== selectedCity) {
        return false;
      }
      return true;
    });
  }, [places, hasChosenLocation, selectedCity, userCoords]);

  const mapCenter =
    selectedPlace?.lat && selectedPlace?.lng
      ? { lat: selectedPlace.lat, lng: selectedPlace.lng }
      : userCoords
      ? userCoords
      : { lat: -6.9933, lng: 110.4203 };

  return (
    <section className="mx-auto w-full max-w-[1440px] px-6 md:px-12 lg:px-16 py-5">
      {/* Bagian Peta & Lokasi Terpilih */}
      <div className="mb-10">
        <div className="w-full h-[360px] rounded-2xl overflow-hidden border border-[#DED5C3] shadow-sm bg-[#EAE4D7]">
          <iframe
            title="Peta Tempat Tenang"
            className="w-full h-full border-0"
            loading="lazy"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${
              mapCenter.lng - 0.015
            }%2C${mapCenter.lat - 0.015}%2C${mapCenter.lng + 0.015}%2C${
              mapCenter.lat + 0.015
            }&layer=mapnik&marker=${mapCenter.lat}%2C${mapCenter.lng}`}
          />
        </div>

        <div className="mt-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-4xl text-[#2C241E]">
              Peta <span className="text-[#B64918]">Tempat Tenang</span>
            </h1>
            <p className="text-sm text-[#5C534A] mt-1">
              {selectedCity === 'gps_current' && detectedRegionLabel
                ? `Menampilkan rekomendasi tempat tenang di sekitar ${detectedRegionLabel}`
                : 'Pilih Kota/Kabupaten atau deteksi lokasimu saat ini untuk menemukan ruang tenang di sekitarmu.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={locating}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                selectedCity === 'gps_current'
                  ? 'bg-[#B64918] text-white border-[#B64918]'
                  : 'bg-[#FAF7F2] text-[#2C241E] border-[#DED5C3] hover:border-[#B64918]'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              {locating ? 'Mendeteksi Lokasi...' : 'Deteksi Lokasi Saya'}
            </button>

            <div className="relative inline-flex items-center">
              <Filter className="w-3.5 h-3.5 text-[#5C534A] absolute left-3.5 pointer-events-none" />
              <select
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setSelectedPlace(null);
                  if (e.target.value !== 'gps_current') {
                    setUserCoords(null);
                    setDetectedRegionLabel(null);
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
          </div>
        </div>

        {locationError && (
          <p className="mt-4 rounded-xl bg-[#FCEAE6] px-4 py-2.5 text-xs text-[#9E3223]">
            {locationError}
          </p>
        )}

        {hasChosenLocation && filteredPlaces.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-medium text-[#B64918] mb-2">
              Lokasi Terpilih
            </p>
            <div className="p-6 rounded-2xl bg-[#EAE4D7] border border-[#DED5C3] min-h-[110px]">
              {selectedPlace ? (
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <span className="text-xs font-medium text-[#B64918]">
                      {selectedPlace.quiet_places.place_category} •{' '}
                      {selectedPlace.quiet_places.noise_level || 'Tenang'}
                    </span>
                    <h2 className="font-serif text-2xl text-[#2C241E] mt-0.5">
                      {selectedPlace.name}
                    </h2>
                    <p className="text-sm text-[#4A4138] mt-1">
                      {selectedPlace.address}
                    </p>
                    {selectedPlace.quiet_places.accessibility_notes && (
                      <p className="text-xs text-[#6B5E52] mt-1.5">
                        Catatan: {selectedPlace.quiet_places.accessibility_notes}
                      </p>
                    )}
                  </div>

                  {selectedPlace.lat && selectedPlace.lng && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedPlace.lat},${selectedPlace.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 px-4 py-2.5 rounded-xl bg-[#B64918] text-white text-xs font-medium hover:bg-[#9A3C12] transition-colors text-center"
                    >
                      Buka di Google Maps
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#7A6F64]">
                  Klik salah satu kartu rekomendasi di bawah untuk melihat detail
                  alamat, catatan suasana, dan titik lokasinya di peta.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bagian Rekomendasi Card Tempat Tenang */}
      <h2 className="font-serif text-3xl text-[#2C241E] mb-6">Rekomendasi</h2>

      {!hasChosenLocation ? (
        <div className="p-10 md:p-14 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E7DEC8] text-[#B64918]">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-2xl text-[#2C241E]">
            Pilih Lokasimu Terlebih Dahulu
          </h3>
          <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto leading-relaxed">
            Silakan pilih Kota/Kabupaten atau deteksi lokasimu saat ini agar
            kami dapat merekomendasikan tempat tenang yang ada di sekitarmu.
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
              className="h-44 rounded-2xl bg-[#EFEAE0] animate-pulse"
            />
          ))}
        </div>
      ) : filteredPlaces.length === 0 ? (
        <div className="p-10 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
          <p className="font-serif text-xl text-[#2C241E]">
            {selectedCity === 'gps_current' && detectedRegionLabel
              ? `Belum ada data tempat tenang untuk wilayah ${detectedRegionLabel}`
              : 'Belum ada data tempat tenang di wilayah yang dipilih'}
          </p>
          <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto">
            Saat ini rekomendasi tempat tenang pada database kami belum mencakup
            area tersebut. Kamu bisa memilih Kota/Kabupaten lain yang tersedia.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCity('all');
              setUserCoords(null);
              setDetectedRegionLabel(null);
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
              isSelected={selectedPlace?.id === place.id}
              onSelect={(item) => setSelectedPlace(item)}
            />
          ))}
        </div>
      )}
    </section>
  );
}