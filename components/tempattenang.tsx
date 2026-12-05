'use client';

import React, { useEffect, useState } from 'react';
import { getActiveQuietPlaces } from '@/lib/queries/tempattenang';
import { QuietPlaceCard, QuietPlaceItem } from '@/components/tempattenangcard';

export default function TempatTenangContent() {
  const [places, setPlaces] = useState<QuietPlaceItem[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<QuietPlaceItem | null>(null);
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

  return (
    <section className="max-w-6xl mx-auto px-4 py-10">
      {/* Bagian Peta & Lokasi Terpilih */}
      <div className="mb-10">
        {/* Peta Interaktif OpenStreetMap */}
        <div className="w-full h-[360px] rounded-2xl overflow-hidden border border-[#DED5C3] shadow-sm bg-[#EAE4D7]">
        <iframe
            title="Peta Tempat Tenang"
            className="w-full h-full border-0"
            loading="lazy"
            src={
            selectedPlace?.lat && selectedPlace?.lng
                ? `https://www.openstreetmap.org/export/embed.html?bbox=${
                    selectedPlace.lng - 0.015
                }%2C${selectedPlace.lat - 0.015}%2C${
                    selectedPlace.lng + 0.015
                }%2C${selectedPlace.lat + 0.015}&layer=mapnik&marker=${
                    selectedPlace.lat
                }%2C${selectedPlace.lng}`
                : `https://www.openstreetmap.org/export/embed.html?bbox=110.37%2C-7.06%2C110.46%2C-6.97&layer=mapnik&marker=-6.9933%2C110.4203`
            }
        />
        </div>
        {/* <MapComponent places={places} selectedPlace={selectedPlace} onSelect={setSelectedPlace} /> */}

        <h1 className="font-serif text-4xl text-[#2C241E] mt-8">
          Peta <span className="text-[#B64918]">Tempat Tenang</span>
        </h1>
        <p className="text-sm text-[#5C534A] mt-1">
          Atasi lelahmu. Temukan ruang tenang dan nyaman untuk menenangkan pikiran di sekitarmu.
        </p>

        {/* Kotak Lokasi Terpilih */}
        <div className="mt-6">
          <p className="text-xs font-medium text-[#B64918] mb-2">Lokasi Terpilih</p>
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
                  <p className="text-sm text-[#4A4138] mt-1">{selectedPlace.address}</p>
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
                Pilih salah satu titik di peta atau klik kartu rekomendasi di bawah untuk melihat detail alamat dan catatan tempat.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bagian Rekomendasi Card Tempat Tenang */}
      <h2 className="font-serif text-3xl text-[#2C241E] mb-6">Rekomendasi</h2>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-[#EFEAE0] animate-pulse" />
          ))}
        </div>
      ) : places.length === 0 ? (
        <p className="text-sm text-[#5C534A]">Belum ada data tempat tenang di database.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {places.map((place) => (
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