'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  FileText,
  CalendarCheck,
  Globe,
} from 'lucide-react';
import { getClinicById } from '@/lib/queries/klinik';
import {
  ClinicItem,
  DEFAULT_CLINIC_IMAGE,
  formatRupiah,
} from '@/components/klinikcard';

const FAVORITE_CLINICS_KEY = 'lelahkah_favorite_clinics';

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

function ClinicDetailSkeleton() {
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

function ClinicDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [clinic, setClinic] = useState<ClinicItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [locatingDistance, setLocatingDistance] = useState<boolean>(false);
  const [isFavorited, setIsFavorited] = useState<boolean>(false);

  useEffect(() => {
    async function fetchClinic() {
      if (!params?.id) return;
      try {
        const data = await getClinicById(params.id);
        setClinic(data as unknown as ClinicItem);
      } catch (err) {
        console.error('Gagal memuat detail klinik:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchClinic();
  }, [params?.id]);

  // Cek status favorit dari localStorage
  useEffect(() => {
    if (!params?.id) return;
    try {
      const saved = localStorage.getItem(FAVORITE_CLINICS_KEY);
      const list: string[] = saved ? JSON.parse(saved) : [];
      setIsFavorited(list.includes(params.id));
    } catch {
      setIsFavorited(false);
    }
  }, [params?.id]);

  // Hitung jarak jika koordinat dari halaman sebelumnya tersedia atau dari GPS
  useEffect(() => {
    if (!clinic?.lat || !clinic?.lng) return;

    const queryLat = searchParams.get('lat');
    const queryLng = searchParams.get('lng');

    if (queryLat && queryLng) {
      const dist = getDistanceKm(
        Number(queryLat),
        Number(queryLng),
        clinic.lat,
        clinic.lng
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
            clinic.lat!,
            clinic.lng!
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
  }, [clinic, searchParams]);

  const handleToggleFavorite = () => {
    if (!clinic) return;
    try {
      const saved = localStorage.getItem(FAVORITE_CLINICS_KEY);
      const list: string[] = saved ? JSON.parse(saved) : [];
      const updated = list.includes(clinic.id)
        ? list.filter((item) => item !== clinic.id)
        : [...list, clinic.id];
      localStorage.setItem(FAVORITE_CLINICS_KEY, JSON.stringify(updated));
      setIsFavorited(updated.includes(clinic.id));
    } catch {
      setIsFavorited((prev) => !prev);
    }
  };

  if (loading) {
    return <ClinicDetailSkeleton />;
  }

  if (!clinic) {
    return (
      <main className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#2C241E]">
          Data klinik tidak ditemukan
        </h1>
        <p className="text-sm text-[#5C534A]">
          Klinik yang kamu cari mungkin sudah tidak aktif atau tautannya
          berubah.
        </p>
        <button
          type="button"
          onClick={() => router.push('/klinik')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B64918] text-white text-xs font-medium cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Klinik
        </button>
      </main>
    );
  }

  const details = clinic.clinics;
  const activeOfferings = (details.clinic_service_offerings || []).filter(
    (o) => o.is_active
  );
  const coverImage = clinic.image_url?.trim() || DEFAULT_CLINIC_IMAGE;

  const googleMapsDirectionUrl =
    clinic.lat && clinic.lng
      ? `https://www.google.com/maps/dir/?api=1&destination=${clinic.lat},${clinic.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${clinic.name} ${clinic.address}`
        )}`;

  const embedMapUrl =
    clinic.lat && clinic.lng
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${
          clinic.lng - 0.008
        }%2C${clinic.lat - 0.006}%2C${clinic.lng + 0.008}%2C${
          clinic.lat + 0.006
        }&layer=mapnik&marker=${clinic.lat}%2C${clinic.lng}`
      : null;

  return (
    <main className="max-w-6xl mx-auto px-6 md:px-12 pt-8 md:pt-10 space-y-10">
      {/* Tombol Kembali (Ikon panah bulat dengan hover & klik) */}
      <div>
        <button
          type="button"
          onClick={() => router.push('/klinik')}
          aria-label="Kembali ke daftar klinik"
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
          alt={clinic.name}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Grid 2 Kolom: Kiri (Nama Klinik & Konten) & Kanan (Card Petunjuk) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ================= KOLOM KIRI ================= */}
        <div className="lg:col-span-7 space-y-8">
          {/* Judul Klinik & Badge */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-[#E7DEC8] text-[#6B4E35]">
                {details.facility_type}
              </span>
              {details.bpjs_accepted && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Menerima BPJS
                </span>
              )}
              {details.emergency_available && (
                <span className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 rounded-full bg-rose-100 text-rose-800">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Layanan Darurat 24 Jam
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl md:text-5xl text-[#2C241E] leading-tight">
              {clinic.name}
            </h1>
          </div>

          {/* Bagian 1: Tentang layanan */}
          <section className="space-y-3">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Tentang layanan
            </h2>
            <p className="text-sm text-[#5C534A] leading-relaxed">
              {clinic.name} merupakan fasilitas layanan kesehatan mental kategori{' '}
              <strong className="text-[#2C241E]">
                {details.facility_type}
              </strong>{' '}
              yang berlokasi di{' '}
              {clinic.district ? `${clinic.district}, ` : ''}
              {clinic.city}.{' '}
              {details.bpjs_accepted
                ? 'Fasilitas ini melayani peserta jaminan kesehatan BPJS maupun pasien umum.'
                : 'Fasilitas ini melayani konsultasi dan pemeriksaan kesehatan mental untuk pasien umum.'}{' '}
              {details.emergency_available
                ? 'Tersedia pula unit layanan darurat untuk penanganan krisis segera.'
                : ''}
            </p>

            {/* Kontak Telepon & Website */}
            <div className="pt-1 flex flex-wrap gap-2.5">
              {clinic.phone && (
                <a
                  href={`tel:${clinic.phone.replace(/[^0-9+]/g, '')}`}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DEC9] text-xs font-medium text-[#2C241E] hover:border-[#B64918]"
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[#B64918]" />
                  {clinic.phone}
                </a>
              )}
              {clinic.website_url && (
                <a
                  href={clinic.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E5DEC9] text-xs font-medium text-[#2C241E] hover:border-[#B64918]"
                >
                  <Globe className="w-3.5 h-3.5 text-[#B64918]" />
                  Situs Resmi Klinik
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </section>

          {/* Bagian 2: Layanan tersedia */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Layanan tersedia
            </h2>

            {activeOfferings.length === 0 ? (
              <p className="text-sm text-[#6E5D55]">
                Informasi detail jenis layanan belum dicantumkan. Silakan
                hubungi nomor kontak klinik untuk jadwal poli terbaru.
              </p>
            ) : (
              <div className="space-y-3">
                {activeOfferings.map((offering) => (
                  <div
                    key={offering.service_catalog.id}
                    className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] shadow-2xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <h3 className="font-semibold text-base text-[#2C241E]">
                        {offering.service_catalog.name}
                      </h3>
                      <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#B64918]/10 text-[#B64918] w-fit">
                        {offering.price_min === 0 && offering.price_max === 0
                          ? 'Gratis / Ditanggung BPJS'
                          : offering.price_min !== null &&
                            offering.price_max !== null
                          ? offering.price_min === offering.price_max
                            ? formatRupiah(offering.price_min)
                            : `${formatRupiah(
                                offering.price_min
                              )} - ${formatRupiah(offering.price_max)}`
                          : 'Hubungi klinik untuk tarif'}
                      </span>
                    </div>
                    {offering.service_catalog.description && (
                      <p className="text-xs md:text-sm text-[#5C534A] mt-2 leading-relaxed">
                        {offering.service_catalog.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Bagian 3: Jam buka */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Jam buka
            </h2>

            {details.operating_hours &&
            Object.keys(details.operating_hours).length > 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] p-5 divide-y divide-[#E5DEC9]">
                {Object.entries(details.operating_hours).map(([day, hours]) => (
                  <div
                    key={day}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-sm"
                  >
                    <span className="capitalize font-medium text-[#2C241E] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#B64918]" />
                      {day.replace(/_/g, ' - ')}
                    </span>
                    <span className="text-[#5C534A] font-medium">{hours}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#6E5D55]">
                Jadwal operasional mengikuti jam pelayanan klinik setempat.
              </p>
            )}
          </section>

          {/* Bagian 4: Sebelum datang */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl md:text-3xl text-[#2C241E]">
              Sebelum datang
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] p-5 space-y-2">
                <FileText className="w-5 h-5 text-[#B64918]" />
                <h3 className="font-semibold text-sm text-[#2C241E]">
                  Siapkan Identitas
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  Bawa KTP/kartu identitas
                  {details.bpjs_accepted
                    ? ', kartu BPJS, dan surat rujukan faskes pertama bila menggunakan BPJS.'
                    : ' untuk proses pendaftaran pasien di loket.'}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] p-5 space-y-2">
                <CalendarCheck className="w-5 h-5 text-[#B64918]" />
                <h3 className="font-semibold text-sm text-[#2C241E]">
                  Konfirmasi Jadwal
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  Hubungi nomor telepon klinik terlebih dahulu untuk memastikan
                  jadwal praktik psikolog atau psikiater pada hari kunjungan.
                </p>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] p-5 space-y-2">
                <CheckCircle2 className="w-5 h-5 text-[#B64918]" />
                <h3 className="font-semibold text-sm text-[#2C241E]">
                  Catatan Keluhan
                </h3>
                <p className="text-xs text-[#5C534A] leading-relaxed">
                  Kamu boleh membawa catatan singkat tentang apa yang sedang
                  dirasakan agar lebih mudah bercerita saat sesi berlangsung.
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
                  : `${clinic.city}`}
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
                  title={`Peta lokasi ${clinic.name}`}
                  src={embedMapUrl}
                  className="w-full h-full border-0"
                  loading="lazy"
                />
              </div>
            )}

            {/* Alamat Lengkap */}
            <div className="pt-1 flex items-start gap-2 text-xs text-[#5C534A] leading-relaxed">
              <MapPin className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
              <span>{clinic.address}</span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function ClinicDetailPage() {
  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#2A1D18] pb-16">
      <Suspense fallback={<ClinicDetailSkeleton />}>
        <ClinicDetailContent />
      </Suspense>
    </div>
  );
}