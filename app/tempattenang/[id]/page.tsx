'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Heart,
  MapPin,
  Navigation,
  Sparkles,
  Star,
  Ticket,
  Volume2,
  Compass,
  Info,
} from 'lucide-react';
import {
  getActiveQuietPlaces,
  getQuietPlaceById,
} from '@/lib/queries/tempattenang';
import {
  DEFAULT_QUIET_PLACE_IMAGE,
  QuietPlaceItem,
} from '@/components/tempattenangcard';

const FAVORITE_QUIET_PLACES_KEY = 'lelahkah_favorite_quiet_places';

const SIMILAR_CARD_STYLES = [
  {
    bg: 'bg-[#6B754E]',
    text: 'text-[#FAF7F2]',
    subtext: 'text-[#FAF7F2]/85',
    badge: 'bg-white/20 text-white',
  },
  {
    bg: 'bg-[#E66E33]',
    text: 'text-[#FAF7F2]',
    subtext: 'text-[#FAF7F2]/90',
    badge: 'bg-white/20 text-white',
  },
  {
    bg: 'bg-[#E4D7C3]',
    text: 'text-[#2C241E]',
    subtext: 'text-[#5C534A]',
    badge: 'bg-[#2C241E]/10 text-[#2C241E]',
  },
];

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

function QuietPlaceDetailSkeleton() {
  return (
    <main className="max-w-6xl mx-auto px-6 md:px-12 py-10 space-y-6">
      <div className="h-11 w-11 rounded-full bg-[#E5DEC9] animate-pulse" />
      <div className="h-80 rounded-2xl bg-[#E5DEC9] animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="h-12 w-2/3 rounded-xl bg-[#E5DEC9] animate-pulse" />
          <div className="h-28 rounded-2xl bg-[#E5DEC9] animate-pulse" />
        </div>
        <div className="lg:col-span-5 h-80 rounded-2xl bg-[#E5DEC9] animate-pulse" />
      </div>
    </main>
  );
}

function QuietPlaceDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [place, setPlace] = useState<QuietPlaceItem | null>(null);
  const [similarPlaces, setSimilarPlaces] = useState<QuietPlaceItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [locatingDistance, setLocatingDistance] = useState<boolean>(false);
  const [isFavorited, setIsFavorited] = useState<boolean>(false);

  useEffect(() => {
    async function fetchDetailAndSimilar() {
      if (!params?.id) return;
      try {
        const [currentData, allPlacesData] = await Promise.all([
          getQuietPlaceById(params.id),
          getActiveQuietPlaces(),
        ]);

        const current = currentData as unknown as QuietPlaceItem;
        setPlace(current);

        const allList = (allPlacesData as unknown as QuietPlaceItem[]) || [];
        const others = allList.filter((item) => item.id !== current.id);

        // Prioritaskan kategori & kota yang sama, lalu lengkapi hingga 3 kartu
        const sameCategoryOrCity = others.filter(
          (item) =>
            item.quiet_places.place_category ===
              current.quiet_places.place_category || item.city === current.city
        );
        const remaining = others.filter(
          (item) => !sameCategoryOrCity.some((s) => s.id === item.id)
        );
        setSimilarPlaces([...sameCategoryOrCity, ...remaining].slice(0, 3));
      } catch (err) {
        console.error('Gagal memuat detail tempat tenang:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDetailAndSimilar();
  }, [params?.id]);

  // Cek status favorit dari localStorage
  useEffect(() => {
    if (!params?.id) return;
    try {
      const saved = localStorage.getItem(FAVORITE_QUIET_PLACES_KEY);
      const list: string[] = saved ? JSON.parse(saved) : [];
      setIsFavorited(list.includes(params.id));
    } catch {
      setIsFavorited(false);
    }
  }, [params?.id]);

  // Hitung jarak dari koordinat query atau GPS
  useEffect(() => {
    if (!place?.lat || !place?.lng) return;

    const queryLat = searchParams.get('lat');
    const queryLng = searchParams.get('lng');

    if (queryLat && queryLng) {
      const dist = getDistanceKm(
        Number(queryLat),
        Number(queryLng),
        place.lat,
        place.lng
      );
      setDistanceKm(Number(dist.toFixed(1)));
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setLocatingDistance(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const dist = getDistanceKm(
            pos.coords.latitude,
            pos.coords.longitude,
            place.lat!,
            place.lng!
          );
          setDistanceKm(Number(dist.toFixed(1)));
          setLocatingDistance(false);
        },
        () => {
          setLocatingDistance(false);
        },
        { timeout: 8000 }
      );
    }
  }, [place, searchParams]);

  const handleToggleFavorite = () => {
    if (!place) return;
    try {
      const saved = localStorage.getItem(FAVORITE_QUIET_PLACES_KEY);
      const list: string[] = saved ? JSON.parse(saved) : [];
      const updated = list.includes(place.id)
        ? list.filter((item) => item !== place.id)
        : [...list, place.id];
      localStorage.setItem(FAVORITE_QUIET_PLACES_KEY, JSON.stringify(updated));
      setIsFavorited(updated.includes(place.id));
    } catch {
      setIsFavorited((prev) => !prev);
    }
  };

  if (loading) {
    return <QuietPlaceDetailSkeleton />;
  }

  if (!place) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#2C241E]">
          Data tempat tenang tidak ditemukan
        </h1>
        <p className="text-sm text-[#5C534A]">
          Tempat yang kamu cari mungkin sudah tidak aktif atau tautannya
          berubah.
        </p>
        <button
          type="button"
          onClick={() => router.push('/tempattenang')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B64918] text-white text-xs font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Tempat Tenang
        </button>
      </main>
    );
  }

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

  const googleMapsDirectionUrl =
    place.lat && place.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${place.name} ${place.address}`
        )}`;

  const embedMapUrl =
    place.lat && place.lng
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${
          place.lng - 0.008
        }%2C${place.lat - 0.006}%2C${place.lng + 0.008}%2C${
          place.lat + 0.006
        }&layer=mapnik&marker=${place.lat}%2C${place.lng}`
      : null;

  const queryString =
    searchParams.get('lat') && searchParams.get('lng')
      ? `?lat=${searchParams.get('lat')}&lng=${searchParams.get('lng')}`
      : '';

  return (
    <main className="max-w-6xl mx-auto px-6 md:px-12 pt-8 md:pt-10 space-y-10">
      {/* Tombol Kembali (Ikon panah bulat dengan hover & klik) */}
      <div>
        <button
          type="button"
          onClick={() => router.push('/tempattenang')}
          aria-label="Kembali ke Tempat Tenang"
          title="Kembali"
          className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[#2C241E] hover:bg-[#E7DEC8]/80 hover:text-[#B64918] active:bg-[#DED1B6] active:scale-95 transition-all duration-200 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>

      {/* Hero Foto Lebar Penuh */}
      <div className="relative w-full h-[260px] sm:h-[380px] md:h-[440px] rounded-2xl overflow-hidden shadow-md border border-[#E5DEC9] bg-[#E5DEC9]">
        <img
          src={coverImage}
          alt={place.name}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Grid 2 Kolom: Kiri (Nama Tempat, Kenapa Cocok, Suasana, Tips) & Kanan (Card Petunjuk) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ================= KOLOM KIRI ================= */}
        <div className="lg:col-span-7 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-[#E7DEC8] text-[#6B4E35]">
                {details.place_category}
              </span>
              {details.noise_level && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-[#EAE3D5] text-[#5A4D41]">
                  <Volume2 className="w-3.5 h-3.5" />
                  {details.noise_level}
                </span>
              )}
              {avgRating && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-amber-100 text-amber-800">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {avgRating} ({approvedReviews.length} ulasan)
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl md:text-5xl text-[#2C241E] leading-tight">
              {place.name}
            </h1>
          </div>

          {/* Box: KENAPA COCOK UNTUKMU */}
          <div className="rounded-2xl bg-[#E8DEC9] border border-[#DDD0B6] p-5">
            <p className="text-[11px] uppercase tracking-widest font-semibold text-[#6E5D50]">
              KENAPA COCOK UNTUKMU
            </p>
            <p className="font-serif text-base md:text-lg text-[#2C241E] mt-1.5 leading-relaxed">
              {details.ambiance
                ? details.ambiance
                : `Suasana ${details.place_category.toLowerCase()} yang ${
                    details.noise_level?.toLowerCase() || 'tenang'
                  }, cocok saat pikiran terasa ramai.`}
            </p>
          </div>

          {/* Bagian: Suasana */}
          <section className="space-y-3">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Suasana
            </h2>
            <p className="text-sm text-[#5C534A] leading-relaxed">
              {place.name} menawarkan ruang{' '}
              <strong className="text-[#2C241E]">
                {details.place_category.toLowerCase()}
              </strong>{' '}
              dengan tingkat kebisingan{' '}
              <strong className="text-[#2C241E]">
                {details.noise_level || 'tenang dan kondusif'}
              </strong>
              .{' '}
              {details.ambiance
                ? `${details.ambiance} Tempat ini ideal untuk duduk sejenak, menarik napas dalam, membaca buku, atau menuliskan isi pikiran tanpa terburu-buru.`
                : 'Lingkungannya nyaman untuk menenangkan diri, beristirahat dari keramaian, dan memulihkan energi emosional.'}
            </p>

            <div className="pt-1 flex flex-wrap gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DEC9] text-xs font-medium text-[#2C241E]">
                <Ticket className="w-3.5 h-3.5 text-[#B64918]" />
                {details.entry_fee_type || 'Gratis / Tanpa tiket masuk'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DEC9] text-xs font-medium text-[#2C241E]">
                <Sparkles className="w-3.5 h-3.5 text-[#B64918]" />
                {place.district ? `${place.district}, ` : ''}
                {place.city}
              </span>
            </div>
          </section>

          {/* Bagian: Tips berkunjung */}
          <section className="space-y-3">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Tips berkunjung
            </h2>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] p-5 space-y-3">
              {details.accessibility_notes && (
                <div className="flex items-start gap-2.5 text-sm text-[#4A4138]">
                  <Info className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    {details.accessibility_notes}
                  </p>
                </div>
              )}

              <div className="flex items-start gap-2.5 text-sm text-[#4A4138]">
                <Clock className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Datang pada pagi hari atau sore menjelang senja di hari kerja
                  untuk mendapatkan suasana paling hening dan nyaman.
                </p>
              </div>

              <div className="flex items-start gap-2.5 text-sm text-[#4A4138]">
                <Compass className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Siapkan earphone, jurnal catatan, atau minuman hangat favoritmu
                  agar waktu jeda terasa lebih menenangkan.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* ================= KOLOM KANAN (STICKY SIDEBAR PETUNJUK) ================= */}
        <aside className="lg:col-span-5 lg:sticky lg:top-10">
          <div className="rounded-3xl bg-[#FAF7F2] border border-[#E5DEC9] p-6 shadow-sm space-y-4">
            <div>
              <p className="text-[11px] uppercase tracking-widest font-semibold text-[#7A6B63]">
                PETUNJUK
              </p>
              <p className="font-serif text-2xl text-[#2C241E] mt-1">
                {distanceKm !== null
                  ? `${distanceKm} km darimu`
                  : locatingDistance
                  ? 'Menghitung jarak...'
                  : `${place.city}`}
              </p>
            </div>

            {/* Tombol Utama: Buka petunjuk arah */}
            <a
              href={googleMapsDirectionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B64918] hover:bg-[#993B12] text-white text-xs md:text-sm font-medium transition-colors shadow-xs"
            >
              <Navigation className="w-4 h-4" />
              Buka petunjuk arah
            </a>

            {/* Tombol Kedua: Simpan ke favorit */}
            <button
              type="button"
              onClick={handleToggleFavorite}
              className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border text-xs md:text-sm font-medium transition-colors cursor-pointer ${
                isFavorited
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-white border-[#DED5C3] text-[#2C241E] hover:border-[#B64918]'
              }`}
            >
              <Heart
                className={`w-4 h-4 ${
                  isFavorited ? 'fill-current text-rose-600' : ''
                }`}
              />
              {isFavorited ? 'Tersimpan di favorit' : 'Simpan ke favorit'}
            </button>

            {/* Preview Peta Lokasi */}
            {embedMapUrl && (
              <div className="w-full h-52 rounded-2xl overflow-hidden border border-[#E5DEC9] bg-[#DCE6E8]">
                <iframe
                  title={`Peta lokasi ${place.name}`}
                  src={embedMapUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            )}

            {/* Alamat Lengkap */}
            <div className="pt-1 flex items-start gap-2 text-xs text-[#5C534A] leading-relaxed">
              <MapPin className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
              <span>{place.address}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* ================= TEMPAT TENANG SERUPA DI DEKATMU ================= */}
      {similarPlaces.length > 0 && (
        <section className="pt-6 space-y-5">
          <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
            Tempat tenang serupa di dekatmu
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {similarPlaces.map((item, idx) => {
              const style =
                SIMILAR_CARD_STYLES[idx % SIMILAR_CARD_STYLES.length];
              return (
                <div
                  key={item.id}
                  onClick={() =>
                    router.push(`/tempattenang/${item.id}${queryString}`)
                  }
                  className={`group cursor-pointer rounded-3xl p-6 min-h-[230px] flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1 shadow-sm hover:shadow-md ${style.bg}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-medium px-3 py-1 rounded-full ${style.badge}`}
                      >
                        {item.quiet_places.place_category}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${style.badge}`}
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>

                    <h3
                      className={`font-serif text-2xl leading-snug ${style.text}`}
                    >
                      {item.name}
                    </h3>

                    <p
                      className={`text-xs leading-relaxed line-clamp-3 ${style.subtext}`}
                    >
                      {item.quiet_places.ambiance ||
                        'Ruang tenang untuk beristirahat sejenak dan menenangkan pikiran.'}
                    </p>
                  </div>

                  <div
                    className={`pt-4 flex items-center gap-1.5 text-xs font-medium ${style.subtext}`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {item.district ? `${item.district}, ` : ''}
                      {item.city}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}

export default function QuietPlaceDetailPage() {
  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#2A1D18] pb-16">
      <Suspense fallback={<QuietPlaceDetailSkeleton />}>
        <QuietPlaceDetailContent />
      </Suspense>
    </div>
  );
}