'use client';

import { useState } from 'react';
import {
  ArrowRight,
  Filter,
  MapPin,
  Phone,
  PhoneCall,
  Search,
} from 'lucide-react';
import Navbar from './navbar';

interface Clinic {
  id: number;
  name: string;
  city: string;
  address: string;
  price: string;
  description: string;
  featured?: boolean;
}

const CLINICS: Clinic[] = [
  {
    id: 1,
    name: 'Klinik ABCD',
    city: 'Semarang',
    address: 'Semarang, Indonesia',
    price: 'Rp. 100.000 - Rp. 150.000',
    description:
      'Menyediakan layanan konseling umum, pengobatan penyakit kejiwaan, hingga keinginan bunuh diri',
  },
  {
    id: 2,
    name: 'Klinik ABCD',
    city: 'Semarang',
    address: 'Semarang, Indonesia',
    price: 'Rp. 100.000 - Rp. 150.000',
    description:
      'Menyediakan layanan konseling umum, pengobatan penyakit kejiwaan, hingga keinginan bunuh diri',
    featured: true,
  },
];

export default function Klinik() {
  const [selectedCity, setSelectedCity] = useState('Semua daerah');
  const visibleClinics = CLINICS.filter(
    (clinic) => selectedCity === 'Semua daerah' || clinic.city === selectedCity
  );

  return (
    <main className="min-h-screen bg-[#F4ECE1] pb-10 text-[#2A1D18]">
      <Navbar />

      <section className="mx-auto w-full max-w-[1440px] px-6 md:px-12 lg:px-16">
        <div className="relative h-[304px] overflow-hidden rounded-lg bg-[#392C34] shadow-[0_12px_24px_rgba(54,39,28,0.2)] sm:h-[380px] lg:h-[480px]">
          <img
            src="https://images.unsplash.com/photo-1573497620053-ea5300f94f21?auto=format&fit=crop&w=1800&q=85"
            alt="Sesi konseling bersama seorang profesional"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#21151B]/65 via-[#21151B]/25 to-transparent" />

          <div className="absolute left-6 top-1/2 max-w-[620px] -translate-y-1/2 text-white sm:left-8 lg:left-12">
            <h1 className="font-serif text-[28px] leading-tight sm:text-4xl lg:text-5xl">
              Temukan Klinik Terdekat
            </h1>
            <p className="mt-1.5 max-w-[370px] text-[10px] leading-[1.45] text-white/90 sm:text-sm">
              Mari mulai tulis kisahmu di sini. Temukan ketenangan dengan
              menuliskan pikiran.
            </p>
            <a
              href="#daftar-klinik"
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#211A17] px-3 py-1.5 text-[10px] font-medium text-white transition-colors hover:bg-[#382922] sm:mt-4 sm:px-4 sm:py-2 sm:text-xs"
            >
              <Search className="h-3 w-3" />
              Telusuri Klinik
            </a>
          </div>

          <a
            href="tel:112"
            className="absolute bottom-12 right-3 inline-flex items-center gap-2 rounded-full bg-[#F20D18] px-3 py-2 text-[9px] font-semibold text-white shadow-md transition-colors hover:bg-red-700 sm:bottom-14 sm:right-5 sm:px-4 sm:text-[11px]"
          >
            Hubungi Nomor Darurat
            <PhoneCall className="h-3.5 w-3.5" />
          </a>
          <a
            href="tel:112"
            aria-label="Hubungi nomor darurat"
            className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#F20D18] text-white shadow-md transition-colors hover:bg-red-700 sm:bottom-4 sm:right-5 sm:h-9 sm:w-9"
          >
            <Phone className="h-4 w-4" />
          </a>
        </div>
      </section>

      <section
        id="daftar-klinik"
        className="mx-auto w-full max-w-[1440px] px-6 pt-5 md:px-12 lg:px-16 lg:pt-8"
      >
        <div className="mb-3 flex items-center justify-between gap-4 sm:mb-5">
          <div>
            <h2 className="font-serif text-[28px] leading-tight sm:text-4xl">
              <span className="text-[#B65E2B]">Klinik</span> Terdekat
            </h2>
            <p className="mt-1 text-[9px] text-[#6E5D55] sm:text-xs">
              Atasi lelahmu. Temukan klinik konseling terdekat
            </p>
          </div>

          <label className="flex h-7 w-[128px] shrink-0 items-center gap-1.5 rounded-lg border border-[#9D9185] px-2 text-[9px] text-[#6E5D55] sm:h-9 sm:w-40 sm:px-3 sm:text-xs">
            <Filter className="h-3 w-3 shrink-0 text-[#2A1D18]" />
            <span className="sr-only">Pilih daerah</span>
            <select
              value={selectedCity}
              onChange={(event) => setSelectedCity(event.target.value)}
              className="w-full cursor-pointer appearance-none bg-transparent outline-none"
            >
              <option value="Semua daerah">Pilih Daerah</option>
              <option value="Semarang">Semarang</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[540px]:grid-cols-2 min-[540px]:gap-3">
          {visibleClinics.map((clinic) => (
            <article
              key={clinic.id}
              className={`grid min-h-[72px] grid-cols-1 gap-y-1 rounded-xl px-3 py-2.5 shadow-[0_8px_18px_rgba(59,42,29,0.16)] min-[540px]:grid-cols-[1fr_auto] min-[540px]:gap-x-2 min-[540px]:px-3.5 min-[540px]:py-2.5 ${
                clinic.featured
                  ? 'bg-gradient-to-r from-[#D99A4E] to-[#B8491D] text-white'
                  : 'bg-[#F8F1E8] text-[#2A1D18]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <h3 className="font-serif text-[18px] leading-tight sm:text-[20px]">
                  {clinic.name}
                </h3>
                <p
                  className={`mt-1 max-w-[270px] text-[7px] leading-[1.35] sm:text-[8px] ${
                    clinic.featured ? 'text-white/80' : 'text-[#82756A]'
                  }`}
                >
                  {clinic.description}
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-0.5 min-[540px]:col-start-2 min-[540px]:row-start-1 min-[540px]:pt-0.5">
                <p className="flex items-center gap-1 text-[7px] min-[540px]:text-[8px]">
                  <MapPin className="h-2 w-2" />
                  {clinic.address}
                </p>
                <p className="flex items-center gap-1 text-[7px] min-[540px]:text-[8px]">
                  <MapPin className="h-2 w-2" />
                  {clinic.price}
                </p>
              </div>

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinic.name}, ${clinic.city}`)}`}
                target="_blank"
                rel="noreferrer"
                className={`mt-1 inline-flex items-center gap-1 self-end justify-self-end whitespace-nowrap text-[8px] min-[540px]:col-start-2 min-[540px]:row-start-2 min-[540px]:mt-0 ${
                  clinic.featured ? 'text-white' : 'text-[#C36B3E]'
                }`}
              >
                Lihat lebih lanjut
                <ArrowRight className="h-3 w-3" />
              </a>
            </article>
          ))}
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={`placeholder-${index}`}
              aria-hidden="true"
              className="h-[72px] rounded-xl bg-[#F5EDE3] shadow-[0_8px_18px_rgba(59,42,29,0.16)]"
            />
          ))}
        </div>
      </section>
    </main>
  );
}