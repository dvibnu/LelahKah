'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  FileText,
  HeartHandshake,
  MapPin,
  Navigation,
  Siren,
  Ticket,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { assessRisk, isElevatedRisk } from '@/lib/safety/risk';
import { getActiveQuietPlaces } from '@/lib/queries/tempattenang';
import {
  getServiceCatalog,
  type ServiceCatalogItem,
} from '@/lib/queries/klinik';
import type { QuietPlaceItem } from '@/components/tempattenangcard';

type CardColor = 'orange' | 'sage' | 'wine';

interface UserNoteSummary {
  id: string;
  title: string;
  plain_text: string;
  card_color: CardColor;
  created_at: string;
  updated_at: string;
}

interface QuietPlaceWithImage extends QuietPlaceItem {
  image_url?: string | null;
}

interface HomeLoggedInProps {
  userId: string;
  onOpenCreateNote: () => void;
}

const NOTE_CARD_STYLES: Record<
  CardColor,
  { bg: string; dot: string; text: string; subtext: string }
> = {
  orange: {
    bg: 'bg-[#FF9B1B]',
    dot: 'bg-[#FF9B1B]',
    text: 'text-[#2A1D18]',
    subtext: 'text-[#2A1D18]/80',
  },
  sage: {
    bg: 'bg-[#74815F]',
    dot: 'bg-[#74815F]',
    text: 'text-white',
    subtext: 'text-white/80',
  },
  wine: {
    bg: 'bg-[#84332F]',
    dot: 'bg-[#84332F]',
    text: 'text-white',
    subtext: 'text-white/80',
  },
};

const FALLBACK_PLACE_IMAGE =
  'https://images.unsplash.com/photo-1527689368864-3a821dbccc34?auto=format&fit=crop&w=800&q=80';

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

function formatGeolocationError(err: GeolocationPositionError): string {
  if (err.code === err.PERMISSION_DENIED) {
    return 'Izin akses lokasi diblokir oleh browser. Klik ikon gembok/pengaturan di sebelah kiri URL browser lalu pilih "Izinkan Lokasi".';
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return 'Sinyal lokasi perangkat tidak tersedia. Pastikan Location Services di Windows/HP aktif.';
  }
  if (err.code === err.TIMEOUT) {
    return 'Waktu deteksi lokasi habis. Coba klik "Deteksi Lokasi Saya" sekali lagi.';
  }
  return 'Gagal mendeteksi lokasi. Silakan coba lagi.';
}

function pickRandomServices(
  services: ServiceCatalogItem[],
  count: number
): ServiceCatalogItem[] {
  const copy = [...services];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

const SERVICE_THEME_KEYWORDS: {
  notePattern: RegExp;
  servicePattern: RegExp;
  weight: number;
}[] = [
  {
    notePattern:
      /\b(krisis|darurat|bunuh\s*diri|bundir|menyakiti\s+diri|self\s*harm|putus\s*asa|panik\s*berat|halusinasi)\b/i,
    servicePattern: /(igd|krisis|darurat|24\s*jam|gawat|psikiatri|psikiater)/i,
    weight: 8,
  },
  {
    notePattern:
      /\b(obat|resep|psikiater|diagnosis|medis|insomnia|susah\s*tidur|depresi|bipolar|skizofrenia|trauma\s*berat)\b/i,
    servicePattern: /(psikiater|obat|medis|sp\.?\s*kj|diagnosis|klinis|terapi)/i,
    weight: 5,
  },
  {
    notePattern:
      /\b(tes|asesmen|kepribadian|iq|minat|bakat|evaluasi|skrining|cek\s*kondisi|gangguan)\b/i,
    servicePattern: /(tes|asesmen|evaluasi|pemetaan|kepribadian|psikologis)/i,
    weight: 5,
  },
  {
    notePattern:
      /\b(stres|cemas|overthinking|gelisah|takut|sedih|kesepian|lelah|capek|burnout|kerja|kuliah|akademik|keluarga|pasangan|hubungan|curhat|konseling|emosi|marah)\b/i,
    servicePattern: /(konseling|psikolog|terapi|dukungan|konsultasi|pendampingan)/i,
    weight: 4,
  },
];

const STOPWORDS = new Set([
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'untuk',
  'pada',
  'dengan',
  'ini',
  'itu',
  'aku',
  'saya',
  'kamu',
  'dia',
  'kita',
  'kami',
  'atau',
  'juga',
  'tidak',
  'bisa',
  'ada',
  'hari',
  'lagi',
  'sangat',
  'banget',
  'sudah',
  'belum',
  'karena',
  'tapi',
  'kalau',
  'jadi',
]);

/**
 * Menentukan daftar rekomendasi layanan klinik dari tabel `service_catalog`.
 * - Jika user belum membuat catatan sama sekali (`notes.length === 0`),
 *   tampilkan 3 layanan secara acak dari `service_catalog` (`name` & `description`).
 * - Jika user sudah memiliki catatan, hitung skor relevansi setiap layanan berdasarkan:
 *   1. Tingkat risiko dari isi catatan (`assessRisk`) untuk memprioritaskan layanan krisis/psikiatri.
 *   2. Kecocokan tema keluhan di catatan dengan nama, kode, dan deskripsi layanan.
 *   3. Kecocokan langsung kata kunci dari catatan dengan `name` dan `description` di `service_catalog`.
 */
function getRecommendedServices(
  notes: UserNoteSummary[],
  services: ServiceCatalogItem[]
): ServiceCatalogItem[] {
  if (services.length === 0) return [];

  if (notes.length === 0) {
    return pickRandomServices(services, 3);
  }

  const recentNotes = notes.slice(0, 5);

  const scored = services.map((service, originalIndex) => {
    const serviceText =
      `${service.code} ${service.name} ${service.description ?? ''}`.toLowerCase();
    let score = 0;

    recentNotes.forEach((note, noteIndex) => {
      const recencyWeight = Math.max(1, 2 - noteIndex * 0.25);
      const noteText = `${note.title} ${note.plain_text}`.toLowerCase();

      // 1. Prioritaskan layanan krisis/medis bila terdeteksi risiko tinggi/sedang
      const risk = assessRisk(noteText);
      if (isElevatedRisk(risk.level)) {
        if (/(igd|krisis|darurat|24\s*jam|gawat)/i.test(serviceText)) {
          score += 12 * recencyWeight;
        }
        if (/(psikiater|psikiatri|obat|medis)/i.test(serviceText)) {
          score += 7 * recencyWeight;
        }
      } else if (risk.level === 'medium') {
        if (/(psikiater|konseling|psikolog|krisis)/i.test(serviceText)) {
          score += 5 * recencyWeight;
        }
      }

      // 2. Cocokkan tema emosional/keluhan pada catatan dengan layanan terkait
      for (const rule of SERVICE_THEME_KEYWORDS) {
        if (rule.notePattern.test(noteText) && rule.servicePattern.test(serviceText)) {
          score += rule.weight * recencyWeight;
        }
      }

      // 3. Cocokkan kata kunci langsung antara catatan dan `name` / `description`
      const tokens = Array.from(
        new Set(
          noteText
            .split(/[^a-z0-9]+/i)
            .filter((token) => token.length >= 4 && !STOPWORDS.has(token))
        )
      );

      for (const token of tokens) {
        if (serviceText.includes(token)) {
          score += 1.5 * recencyWeight;
        }
      }
    });

    return { service, score, originalIndex };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  return scored.slice(0, 3).map((item) => item.service);
}

function getServiceIcon(index: number) {
  if (index === 0) return HeartHandshake;
  if (index === 1) return FileText;
  return Siren;
}

export default function HomeLoggedIn({
  userId,
  onOpenCreateNote,
}: HomeLoggedInProps) {
  const router = useRouter();

  const [notes, setNotes] = useState<UserNoteSummary[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);

  const [quietPlaces, setQuietPlaces] = useState<QuietPlaceWithImage[]>([]);
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [serviceCatalog, setServiceCatalog] = useState<ServiceCatalogItem[]>(
    []
  );
  const [isLoadingServices, setIsLoadingServices] = useState(true);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    const loadUserNotes = async () => {
      try {
        const { data, error } = await supabase
          .from('private_notes')
          .select('id, title, plain_text, card_color, created_at, updated_at')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false });

        if (!error && data && active) {
          setNotes(data as UserNoteSummary[]);
        }
      } catch (error) {
        console.error('Gagal memuat catatan user:', error);
      } finally {
        if (active) setIsLoadingNotes(false);
      }
    };

    const loadServices = async () => {
      try {
        const data = await getServiceCatalog();
        if (active) setServiceCatalog(data);
      } catch (error) {
        console.error('Gagal memuat service_catalog:', error);
      } finally {
        if (active) setIsLoadingServices(false);
      }
    };

    loadUserNotes();
    loadServices();

    return () => {
      active = false;
    };
  }, [userId]);

  const handleDetectLocation = async () => {
    if (!navigator.geolocation) {
      setLocationError('Browser kamu tidak mendukung deteksi lokasi GPS.');
      return;
    }

    setLocating(true);
    setLocationError(null);

    try {
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            maximumAge: 30000,
            timeout: 15000,
          });
        }
      );

      const coords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };

      if (quietPlaces.length === 0) {
        const data = await getActiveQuietPlaces();
        setQuietPlaces((data as unknown as QuietPlaceWithImage[]) || []);
      }

      setUserCoords(coords);
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'code' in err &&
        typeof (err as GeolocationPositionError).code === 'number'
      ) {
        setLocationError(formatGeolocationError(err as GeolocationPositionError));
      } else {
        setLocationError('Gagal memuat rekomendasi tempat tenang.');
      }
    } finally {
      setLocating(false);
    }
  };

  const latestNote = notes[0] ?? null;

  const nearestPlaces = useMemo(() => {
    if (!userCoords) return [];

    return [...quietPlaces]
      .filter((place) => place.lat !== null && place.lng !== null)
      .sort((a, b) => {
        const distA = getDistanceKm(
          userCoords.lat,
          userCoords.lng,
          a.lat as number,
          a.lng as number
        );
        const distB = getDistanceKm(
          userCoords.lat,
          userCoords.lng,
          b.lat as number,
          b.lng as number
        );
        return distA - distB;
      })
      .slice(0, 2);
  }, [quietPlaces, userCoords]);

  const recommendedServices = useMemo(
    () => getRecommendedServices(notes, serviceCatalog),
    [notes, serviceCatalog]
  );

  return (
    <>
      {/* ================= SECTION 1: LANJUTKAN CERITAMU ================= */}
      <section
        id="cerita"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-14"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
              Lanjutkan <span className="text-[#B65E2B]">Ceritamu</span>
            </h2>
            <p className="text-sm text-[#6E5D55] mt-2">
              Lanjutkan cerita terakhirmu, bagaimana perasaanmu hari ini?
            </p>
          </div>

          <Link
            href="/cerita"
            className="inline-flex items-center gap-1.5 text-xs md:text-sm font-medium text-[#B65E2B] hover:underline shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isLoadingNotes ? (
          <div className="max-w-xl h-72 rounded-lg bg-[#E6DFD3] animate-pulse" />
        ) : latestNote ? (
          (() => {
            const style =
              NOTE_CARD_STYLES[latestNote.card_color] ??
              NOTE_CARD_STYLES.orange;
            const formattedDate = new Date(
              latestNote.updated_at || latestNote.created_at
            ).toLocaleDateString('id-ID');

            return (
              <div
                onClick={() => router.push('/cerita')}
                className={`max-w-xl rounded-lg p-5 pb-6 shadow-sm cursor-pointer transition-transform hover:-translate-y-1 ${style.bg}`}
              >
                <div className="bg-white rounded-sm px-6 py-5 shadow-inner min-h-[190px] flex flex-col">
                  <div className="flex items-center justify-center gap-1.5 mb-4">
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                  </div>
                  <p className="text-xs leading-[1.85] text-[#4A3D37] text-justify line-clamp-6 whitespace-pre-wrap">
                    {latestNote.plain_text}
                  </p>
                </div>

                <div className="mt-4">
                  <h3 className={`font-serif text-2xl ${style.text} truncate`}>
                    {latestNote.title || 'Catatan Tanpa Judul'}
                  </h3>
                  <p className={`text-xs mt-0.5 ${style.subtext}`}>
                    {formattedDate}
                  </p>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="max-w-xl rounded-2xl border border-[#DED5C3] bg-[#F4EFE6] p-8">
            <h3 className="font-serif text-2xl text-[#2A1D18]">
              Belum ada catatan
            </h3>
            <p className="mt-2 text-sm text-[#5C534A] leading-relaxed">
              Kamu belum menulis cerita apa pun. Mulai tulis catatan pertamamu
              untuk mencurahkan perasaan hari ini.
            </p>
            <button
              type="button"
              onClick={onOpenCreateNote}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#B64918] hover:bg-[#9A3C12] px-5 py-2.5 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Mulai Menulis
            </button>
          </div>
        )}
      </section>

      {/* ================= SECTION 2: TEMPAT TENANG UNTUKMU ================= */}
      <section
        id="tempat-tenang"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 py-14"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
              <span className="text-[#B65E2B]">Tempat Tenang</span> Untukmu
            </h2>
            <p className="text-sm text-[#6E5D55] mt-2">
              Atasi lelahmu. Temukan tempat tenang yang sesuai untukmu.
            </p>
          </div>

          <Link
            href="/tempattenang"
            className="inline-flex items-center gap-1.5 text-xs md:text-sm font-medium text-[#B65E2B] hover:underline shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {!userCoords ? (
          <div className="p-10 md:p-14 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E7DEC8] text-[#B64918]">
              <MapPin className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-2xl text-[#2C241E]">
              Pilih Lokasimu Terlebih Dahulu
            </h3>
            <p className="text-sm text-[#5C534A] mt-2 max-w-md mx-auto leading-relaxed">
              Izinkan akses lokasi perangkatmu untuk melihat rekomendasi tempat
              tenang terdekat di sekitarmu.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={locating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B64918] hover:bg-[#9A3C12] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locating ? 'Mendeteksi Lokasi...' : 'Deteksi Lokasi Saya'}
              </button>
            </div>
            {locationError && (
              <p className="mt-4 rounded-xl bg-[#FCEAE6] px-4 py-2.5 text-xs text-[#9E3223] max-w-lg mx-auto">
                {locationError}
              </p>
            )}
          </div>
        ) : nearestPlaces.length === 0 ? (
          <div className="p-10 rounded-3xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
            <p className="font-serif text-xl text-[#2C241E]">
              Belum ada data tempat tenang di sekitar lokasimu
            </p>
            <Link
              href="/tempattenang"
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#2C241E] text-white text-xs font-medium hover:bg-[#49372C]"
            >
              Jelajahi Halaman Tempat Tenang
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {nearestPlaces.map((place) => {
              const details = place.quiet_places;
              return (
                <div
                  key={place.id}
                  onClick={() => router.push(`/tempattenang/${place.id}`)}
                  className="group cursor-pointer rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] overflow-hidden shadow-sm transition-all hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="p-4 pb-0">
                      <div className="h-52 w-full overflow-hidden rounded-xl bg-[#EAE4D7]">
                        <img
                          src={place.image_url || FALLBACK_PLACE_IMAGE}
                          alt={place.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    </div>

                    <div className="p-6 pb-4">
                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 mb-2">
                        <h3 className="font-serif text-2xl text-[#B64918]">
                          {place.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-[#5C534A] shrink-0">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {place.district ? `${place.district}, ` : ''}
                            {place.city}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-[#5C534A] line-clamp-2">
                        {details.ambiance ||
                          'Lingkungan yang sejuk, cocok untuk menenangkan pikiran.'}
                      </p>
                    </div>
                  </div>

                  <div className="mx-6 mb-6 pt-3 border-t border-[#E5DEC9] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#3F3730]">
                      <Ticket className="w-3.5 h-3.5 shrink-0" />
                      <span>{details.entry_fee_type || 'Gratis'}</span>
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B64918] group-hover:translate-x-0.5 transition-transform">
                      Lihat lebih lanjut
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ================= SECTION 3: TEMUKAN BANTUAN ================= */}
      <section
        id="klinik"
        className="w-full max-w-[1440px] mx-auto px-6 md:px-12 lg:px-16 pt-14 pb-24"
      >
        <div className="mb-8">
          <h2 className="font-serif text-4xl md:text-5xl text-[#2A1D18]">
            Temukan <span className="text-[#B65E2B]">Bantuan</span>
          </h2>
          <p className="text-sm text-[#6E5D55] mt-2">
            Sedang sangat lelah? Temukan bantuan sesuai kebutuhanmu
          </p>
        </div>

        {isLoadingServices ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 rounded-xl bg-[#E6DFD3] animate-pulse"
              />
            ))}
          </div>
        ) : recommendedServices.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#F4EFE6] border border-[#E5DEC9] text-sm text-[#5C534A]">
            Belum ada data layanan pada tabel <code>service_catalog</code>.
          </div>
        ) : (
          <div className="space-y-4">
            {recommendedServices.map((service, index) => {
              const isAmber = index % 2 === 1;
              const Icon = getServiceIcon(index);

              return (
                <Link
                  key={service.id}
                  href={`/klinik?search=${encodeURIComponent(service.name)}`}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl px-6 py-5 text-white shadow-sm transition-transform hover:-translate-y-0.5 ${
                    isAmber ? 'bg-[#D59B52]' : 'bg-[#6F2D27]'
                  }`}
                >
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-5 h-5 shrink-0 text-white/90" />
                      <h3 className="font-serif text-xl md:text-2xl">
                        {service.name}
                      </h3>
                    </div>
                    {service.description && (
                      <p className="mt-1.5 text-xs md:text-sm leading-relaxed text-white/90">
                        {service.description}
                      </p>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white shrink-0">
                    Lihat lebih lanjut
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
