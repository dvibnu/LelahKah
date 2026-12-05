'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  PhoneCall,
  Filter,
  X,
  MapPin,
  Clock,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { getActiveClinics } from '@/lib/queries/klinik';
import {
  ClinicCard,
  ClinicItem,
  formatRupiah,
} from '@/components/klinikcard';
import Navbar from '@/components/navbar';

export default function KlinikPageContent() {
  const [clinics, setClinics] = useState<ClinicItem[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');
  const [onlyBpjs, setOnlyBpjs] = useState<boolean>(false);
  const [onlyEmergency, setOnlyEmergency] = useState<boolean>(false);
  const [activeClinicModal, setActiveClinicModal] = useState<ClinicItem | null>(
    null
  );
  const [showEmergencyModal, setShowEmergencyModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const listSectionRef = useRef<HTMLDivElement>(null);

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
    loadClinics();
  }, []);

  // Ambil daftar daerah/kecamatan unik secara dinamis dari database
  const districts = useMemo(() => {
    const unique = new Set<string>();
    clinics.forEach((c) => {
      if (c.district) unique.add(c.district);
    });
    return Array.from(unique).sort();
  }, [clinics]);

  // Filter klinik berdasarkan daerah, BPJS, dan Darurat
  const filteredClinics = useMemo(() => {
    return clinics.filter((c) => {
      if (selectedDistrict !== 'all' && c.district !== selectedDistrict) {
        return false;
      }
      if (onlyBpjs && !c.clinics.bpjs_accepted) return false;
      if (onlyEmergency && !c.clinics.emergency_available) return false;
      return true;
    });
  }, [clinics, selectedDistrict, onlyBpjs, onlyEmergency]);

  const scrollToClinics = () => {
    listSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <Navbar />

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* 1. HERO BANNER */}
        <div className="relative rounded-3xl overflow-hidden min-h-[360px] md:min-h-[420px] flex items-end p-8 md:p-12 shadow-md bg-[#3B2B20]">
          {/* Background Image - ganti '/hero-klinik.jpg' sesuai nama file gambarmu di folder public/ */}
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/hero-klinik.jpg')" }}
          />
          {/* Overlay gradasi agar teks putih kontras & mudah dibaca */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#1E1610]/85 via-[#1E1610]/50 to-transparent" />

          {/* Konten Kiri Hero */}
          <div className="relative z-10 max-w-lg my-auto">
            <h1 className="font-serif text-4xl md:text-5xl text-white leading-tight">
              Temukan Klinik Terdekat
            </h1>
            <p className="text-sm md:text-base text-white/90 mt-3 leading-relaxed">
              Jangan memendamnya sendirian. Temukan layanan konseling psikolog,
              psikiater, dan fasilitas kesehatan mental terpercaya di sekitarmu.
            </p>

            <button
              type="button"
              onClick={scrollToClinics}
              className="mt-6 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-[#1F1A17] hover:bg-[#B64918] text-white text-sm font-medium transition-colors shadow-md cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Telusuri Klinik
            </button>
          </div>

          {/* Tombol Darurat Interaktif (Bulat saat normal, melebar saat di-hover) */}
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

        {/* 2. HEADER SECTION & FILTER DAERAH */}
        <div
          ref={listSectionRef}
          className="mt-12 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div>
            <h2 className="font-serif text-3xl md:text-4xl text-[#2C241E]">
              Klinik Terdekat
            </h2>
            <p className="text-sm text-[#5C534A] mt-1">
              Atasi lelahmu. Temukan layanan konseling dan bantuan profesional
              terkurasi.
            </p>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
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

            {/* Dropdown Pilih Daerah */}
            <div className="relative inline-flex items-center">
              <Filter className="w-3.5 h-3.5 text-[#5C534A] absolute left-3.5 pointer-events-none" />
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                aria-label="Pilih Daerah"
                className="pl-9 pr-8 py-2 rounded-xl text-xs font-medium bg-[#FAF7F2] text-[#2C241E] border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
              >
                <option value="all">Pilih Daerah (Semua)</option>
                {districts.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 3. GRID CARD KLINIK DINAMIS */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-48 rounded-2xl bg-[#EFEAE0] animate-pulse"
              />
            ))}
          </div>
        ) : filteredClinics.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#F4EFE6] border border-[#E5DEC9] text-center">
            <p className="text-sm text-[#5C534A]">
              Tidak ada klinik yang sesuai dengan filter yang dipilih.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedDistrict('all');
                setOnlyBpjs(false);
                setOnlyEmergency(false);
              }}
              className="mt-3 text-xs font-medium text-[#B64918] underline cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredClinics.map((clinic) => (
              <ClinicCard
                key={clinic.id}
                clinic={clinic}
                isSelected={activeClinicModal?.id === clinic.id}
                onSelect={(item) => setActiveClinicModal(item)}
              />
            ))}
          </div>
        )}

        {/* 4. MODAL DETAIL KLINIK & RINCIAN LAYANAN */}
        {activeClinicModal && (
          <div
            onClick={() => setActiveClinicModal(null)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 md:p-8 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#E7DEC8] text-[#6B4E35]">
                      {activeClinicModal.clinics.facility_type}
                    </span>
                    {activeClinicModal.clinics.bpjs_accepted && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        <ShieldCheck className="w-3.5 h-3.5" /> Menerima BPJS
                      </span>
                    )}
                    {activeClinicModal.clinics.emergency_available && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                        <AlertCircle className="w-3.5 h-3.5" /> IGD 24 Jam
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-3xl text-[#B64918]">
                    {activeClinicModal.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveClinicModal(null)}
                  className="p-2 rounded-full hover:bg-black/5 text-[#5C534A] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Info Alamat, Telepon & Jam Operasional */}
              <div className="mt-4 space-y-2 text-sm text-[#4A4138] bg-[#F4EFE6] p-4 rounded-2xl border border-[#E5DEC9]">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
                  <span>{activeClinicModal.address}</span>
                </p>
                {activeClinicModal.phone && (
                  <p className="flex items-center gap-2">
                    <PhoneCall className="w-4 h-4 text-[#B64918] shrink-0" />
                    <span>{activeClinicModal.phone}</span>
                  </p>
                )}
                {activeClinicModal.clinics.operating_hours && (
                  <div className="flex items-start gap-2">
                    <Clock className="w-4 h-4 text-[#B64918] shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      {Object.entries(
                        activeClinicModal.clinics.operating_hours
                      ).map(([key, val]) => (
                        <p key={key}>
                          <span className="capitalize font-medium">
                            {key.replace('_', ' - ')}:
                          </span>{' '}
                          {val}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Daftar Layanan & Penjelasan dari service_catalog.description */}
              <div className="mt-6">
                <h4 className="font-serif text-xl text-[#2C241E] mb-3">
                  Layanan Tersedia
                </h4>
                <div className="space-y-3">
                  {activeClinicModal.clinics.clinic_service_offerings
                    .filter((o) => o.is_active)
                    .map((offering) => (
                      <div
                        key={offering.service_catalog.id}
                        className="p-4 rounded-2xl bg-white border border-[#E5DEC9]"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <p className="font-semibold text-sm text-[#2C241E]">
                            {offering.service_catalog.name}
                          </p>
                          <span className="text-xs font-semibold text-[#B64918]">
                            {offering.price_min === 0 &&
                            offering.price_max === 0
                              ? 'Gratis / BPJS'
                              : offering.price_min !== null &&
                                offering.price_max !== null
                              ? `${formatRupiah(offering.price_min)} - ${formatRupiah(
                                  offering.price_max
                                )}`
                              : 'Hubungi klinik'}
                          </span>
                        </div>
                        {offering.service_catalog.description && (
                          <p className="text-xs text-[#5C534A] mt-1.5 leading-relaxed">
                            {offering.service_catalog.description}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* Tombol Aksi Bawah */}
              <div className="mt-6 flex flex-wrap gap-3 justify-end">
                {activeClinicModal.lat && activeClinicModal.lng && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${activeClinicModal.lat},${activeClinicModal.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DED5C3] text-xs font-medium text-[#2C241E] hover:bg-[#F4EFE6]"
                  >
                    Buka di Google Maps
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {activeClinicModal.phone && (
                  <a
                    href={`tel:${activeClinicModal.phone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B64918] hover:bg-[#9A3C12] text-white text-xs font-medium"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Hubungi Klinik
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. MODAL KONTAK DARURAT KRISIS */}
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