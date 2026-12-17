'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Trees,
  Plus,
  Pencil,
  Trash2,
  X,
  Search,
  AlertCircle,
  Layers,
  Power,
  Users,
  Filter,
  RotateCcw,
  Menu,
  MapPin,
  ShieldCheck,
  LogOut,
  User,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type AdminMenu = 'dashboard' | 'clinics' | 'quiet_places' | 'services';

interface ServiceCatalog {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

interface ClinicOfferingInput {
  service_id: string;
  price_min: string;
  price_max: string;
  is_active: boolean;
}

interface BeforeVisitItem {
  title: string;
  description: string;
}

const DEFAULT_BEFORE_VISIT: BeforeVisitItem[] = [
  {
    title: 'Siapkan Identitas',
    description:
      'Bawa KTP/kartu identitas, kartu BPJS, dan surat rujukan faskes pertama bila menggunakan BPJS.',
  },
  {
    title: 'Konfirmasi Jadwal',
    description:
      'Hubungi nomor telepon klinik terlebih dahulu untuk memastikan jadwal praktik psikolog atau psikiater pada hari kunjungan.',
  },
  {
    title: 'Catatan Keluhan',
    description:
      'Kamu boleh membawa catatan singkat tentang apa yang sedang dirasakan agar lebih mudah bercerita saat sesi berlangsung.',
  },
];

const DEFAULT_VISIT_TIPS =
  'Datang pada pagi hari atau sore menjelang senja di hari kerja untuk mendapatkan suasana paling hening dan nyaman.\nSiapkan earphone, jurnal catatan, atau minuman hangat favoritmu agar waktu jeda terasa lebih menenangkan.';

const NOISE_LABELS: Record<string, string> = {
  very_low: 'Sangat Hening',
  low: 'Tenang',
  moderate: 'Sedang',
};

const MAX_PHOTO_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PHOTO_DIMENSION = 1280;

function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      try {
        const sourceWidth = image.naturalWidth || image.width;
        const sourceHeight = image.naturalHeight || image.height;
        const scale = Math.min(
          1,
          MAX_PHOTO_DIMENSION / Math.max(sourceWidth, sourceHeight)
        );
        const width = Math.max(1, Math.round(sourceWidth * scale));
        const height = Math.max(1, Math.round(sourceHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas tidak tersedia');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memuat gambar'));
    };

    image.src = objectUrl;
  });
}

interface PhotoInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function PhotoInput({ label, value, onChange }: PhotoInputProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmbeddedPhoto = value.startsWith('data:');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (JPG, PNG, WEBP, dll).');
      return;
    }

    if (file.size > MAX_PHOTO_FILE_SIZE) {
      setError('Ukuran foto maksimal 5 MB.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      onChange(dataUrl);
    } catch {
      setError('Gagal memproses foto. Silakan coba foto lain.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="md:col-span-2">
      <label className="font-semibold block mb-1">{label}</label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex h-24 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DED5C3] bg-white">
          {value ? (
            <img
              src={value}
              alt="Pratinjau foto"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="px-2 text-center text-[10px] text-[#8C7B70]">
              Belum ada foto
            </span>
          )}
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex items-center justify-center rounded-xl px-4 py-2 text-xs font-medium text-white transition-colors ${
                isProcessing
                  ? 'cursor-wait bg-[#B64918]/60'
                  : 'cursor-pointer bg-[#B64918] hover:bg-[#9A3C12]'
              }`}
            >
              {isProcessing
                ? 'Memproses...'
                : value
                  ? 'Ganti Foto'
                  : 'Pilih Foto'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
                disabled={isProcessing}
              />
            </label>

            {value && !isProcessing && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setError(null);
                }}
                className="rounded-xl border border-[#DED5C3] px-4 py-2 text-xs text-[#5C4A3E] hover:bg-[#F0E8DA] cursor-pointer"
              >
                Hapus Foto
              </button>
            )}
          </div>

          <input
            type="url"
            value={isEmbeddedPhoto ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={
              isEmbeddedPhoto
                ? 'Foto dari perangkat aktif. Tempel URL untuk mengganti.'
                : 'Atau tempel URL foto di sini...'
            }
            className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
          />

          <p className="text-[10px] leading-relaxed text-[#8C7B70]">
            {isEmbeddedPhoto
              ? 'Foto diunggah dari perangkat dan otomatis diperkecil.'
              : 'PNG/JPG/WEBP maksimal 5 MB. Foto akan otomatis diperkecil.'}
          </p>

          {error && (
            <p role="alert" className="text-[10px] text-[#9E3223]">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const supabase = createClient();
  const router = useRouter();

  const [activeMenu, setActiveMenu] = useState<AdminMenu>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [adminName, setAdminName] = useState<string>('Admin');

  // Data States
  const [clinics, setClinics] = useState<any[]>([]);
  const [quietPlaces, setQuietPlaces] = useState<any[]>([]);
  const [services, setServices] = useState<ServiceCatalog[]>([]);
  const [totalUsers, setTotalUsers] = useState<number>(0);

  // Filter States — Klinik
  const [clinicSearch, setClinicSearch] = useState('');
  const [clinicCityFilter, setClinicCityFilter] = useState('all');
  const [clinicTypeFilter, setClinicTypeFilter] = useState('all');
  const [clinicStatusFilter, setClinicStatusFilter] = useState('all');
  const [clinicOnlyBpjs, setClinicOnlyBpjs] = useState(false);
  const [clinicOnlyEmergency, setClinicOnlyEmergency] = useState(false);

  // Filter States — Tempat Tenang
  const [quietSearch, setQuietSearch] = useState('');
  const [quietCityFilter, setQuietCityFilter] = useState('all');
  const [quietCategoryFilter, setQuietCategoryFilter] = useState('all');
  const [quietNoiseFilter, setQuietNoiseFilter] = useState('all');
  const [quietStatusFilter, setQuietStatusFilter] = useState('all');

  // Filter States — Katalog Layanan
  const [serviceSearch, setServiceSearch] = useState('');

  // Modal States
  const [isClinicModalOpen, setIsClinicModalOpen] = useState(false);
  const [editingClinicId, setEditingClinicId] = useState<string | null>(null);

  const [isQuietModalOpen, setIsQuietModalOpen] = useState(false);
  const [editingQuietId, setEditingQuietId] = useState<string | null>(null);

  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceCatalog | null>(
    null
  );

  // Form State: Klinik
  const [clinicForm, setClinicForm] = useState({
    name: '',
    city: 'Kota Semarang',
    district: '',
    address: '',
    image_url: '',
    lat: '',
    lng: '',
    phone: '',
    website_url: '',
    is_active: true,
    facility_type: 'Biro Psikologi',
    bpjs_accepted: false,
    emergency_available: false,
    operating_hours_text: 'Senin - Jumat: 08.00 - 17.00',
    before_visit_notes: DEFAULT_BEFORE_VISIT.map((item) => ({ ...item })),
  });
  const [selectedOfferings, setSelectedOfferings] = useState<
    Record<string, ClinicOfferingInput>
  >({});

  // Form State: Tempat Tenang
  const [quietForm, setQuietForm] = useState({
    name: '',
    city: 'Kota Semarang',
    district: '',
    address: '',
    image_url: '',
    lat: '',
    lng: '',
    phone: '',
    website_url: '',
    is_active: true,
    place_category: 'Taman Kota',
    ambiance_tags: 'Rindang, Tenang, Cocok untuk Journaling',
    noise_level: 'low',
    entry_fee_min: '0',
    entry_fee_max: '0',
    entry_fee_label: 'Gratis',
    best_visit_time: 'Pagi (06.30 - 09.00) atau Sore (16.00 - 17.30)',
    visit_tips: DEFAULT_VISIT_TIPS,
  });

  // Form State: Master Service Catalog
  const [serviceForm, setServiceForm] = useState({
    code: '',
    name: '',
    description: '',
  });

  useEffect(() => {
    checkAdminAndFetch();
  }, []);

  async function checkAdminAndFetch() {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setIsAuthorized(false);
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      setIsAuthorized(false);
      setLoading(false);
      return;
    }

    const displayName =
      (user.user_metadata?.username as string) ||
      (user.user_metadata?.full_name as string) ||
      user.email?.split('@')[0] ||
      'Admin';
    setAdminName(displayName);

    setIsAuthorized(true);
    await fetchAllData();
    setLoading(false);
  }

  async function fetchAllData() {
    const [clinicsRes, quietRes, servicesRes, profilesCountRes] =
      await Promise.all([
        supabase
          .from('locations')
          .select(
            `
            *,
            clinics!inner (
              *,
              clinic_service_offerings (
                *,
                service_catalog (*)
              )
            )
          `
          )
          .eq('location_type', 'clinic')
          .order('created_at', { ascending: false }),

        supabase
          .from('locations')
          .select(
            `
            *,
            quiet_places!inner (*)
          `
          )
          .eq('location_type', 'quiet_place')
          .order('created_at', { ascending: false }),

        supabase
          .from('service_catalog')
          .select('*')
          .order('name', { ascending: true }),

        supabase.from('profiles').select('*', { count: 'exact', head: true }),
      ]);

    if (clinicsRes.data) setClinics(clinicsRes.data);
    if (quietRes.data) setQuietPlaces(quietRes.data);
    if (servicesRes.data) setServices(servicesRes.data);
    if (typeof profilesCountRes.count === 'number') {
      setTotalUsers(profilesCountRes.count);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  // ==========================================
  // DATA ANALITIK UNTUK DASHBOARD GRAFIK
  // ==========================================
  const analytics = useMemo(() => {
    const activeClinicsCount = clinics.filter((c) => c.is_active).length;
    const activeQuietCount = quietPlaces.filter((q) => q.is_active).length;
    const bpjsCount = clinics.filter((c) => c.clinics?.bpjs_accepted).length;
    const emergencyCount = clinics.filter(
      (c) => c.clinics?.emergency_available
    ).length;

    const cityMap: Record<
      string,
      { city: string; clinics: number; quietPlaces: number; total: number }
    > = {};

    clinics.forEach((c) => {
      const city = (c.city || 'Lainnya').trim();
      if (!cityMap[city]) {
        cityMap[city] = { city, clinics: 0, quietPlaces: 0, total: 0 };
      }
      cityMap[city].clinics += 1;
      cityMap[city].total += 1;
    });

    quietPlaces.forEach((q) => {
      const city = (q.city || 'Lainnya').trim();
      if (!cityMap[city]) {
        cityMap[city] = { city, clinics: 0, quietPlaces: 0, total: 0 };
      }
      cityMap[city].quietPlaces += 1;
      cityMap[city].total += 1;
    });

    const cityDistribution = Object.values(cityMap).sort(
      (a, b) => b.total - a.total
    );
    const maxCityTotal =
      cityDistribution.length > 0 ? cityDistribution[0].total : 1;

    const facilityMap: Record<string, number> = {};
    clinics.forEach((c) => {
      const type = c.clinics?.facility_type || 'Lainnya';
      facilityMap[type] = (facilityMap[type] || 0) + 1;
    });
    const facilityDistribution = Object.entries(facilityMap)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    const categoryMap: Record<string, number> = {};
    quietPlaces.forEach((q) => {
      const cat = q.quiet_places?.place_category || 'Lainnya';
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    });
    const categoryDistribution = Object.entries(categoryMap)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    return {
      activeClinicsCount,
      activeQuietCount,
      bpjsCount,
      emergencyCount,
      cityDistribution,
      maxCityTotal,
      facilityDistribution,
      categoryDistribution,
    };
  }, [clinics, quietPlaces]);

  // Opsi unik untuk dropdown filter
  const clinicCities = useMemo(
    () =>
      Array.from(
        new Set(clinics.map((c) => (c.city || '').trim()).filter(Boolean))
      ).sort(),
    [clinics]
  );

  const clinicTypes = useMemo(
    () =>
      Array.from(
        new Set(clinics.map((c) => c.clinics?.facility_type).filter(Boolean))
      ).sort(),
    [clinics]
  );

  const quietCities = useMemo(
    () =>
      Array.from(
        new Set(quietPlaces.map((q) => (q.city || '').trim()).filter(Boolean))
      ).sort(),
    [quietPlaces]
  );

  const quietCategories = useMemo(
    () =>
      Array.from(
        new Set(
          quietPlaces.map((q) => q.quiet_places?.place_category).filter(Boolean)
        )
      ).sort(),
    [quietPlaces]
  );

  // ==========================================
  // HANDLER CRUD KLINIK
  // ==========================================
  function openCreateClinic() {
    setEditingClinicId(null);
    setClinicForm({
      name: '',
      city: 'Kota Semarang',
      district: '',
      address: '',
      image_url: '',
      lat: '',
      lng: '',
      phone: '',
      website_url: '',
      is_active: true,
      facility_type: 'Biro Psikologi',
      bpjs_accepted: false,
      emergency_available: false,
      operating_hours_text: 'Senin - Jumat: 08.00 - 17.00',
      before_visit_notes: DEFAULT_BEFORE_VISIT.map((item) => ({ ...item })),
    });
    setSelectedOfferings({});
    setIsClinicModalOpen(true);
  }

  function openEditClinic(item: any) {
    setEditingClinicId(item.id);
    const hoursObj = item.clinics.operating_hours || {};
    const hoursString = Object.entries(hoursObj)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');

    setClinicForm({
      name: item.name || '',
      city: item.city || 'Kota Semarang',
      district: item.district || '',
      address: item.address || '',
      image_url: item.image_url || '',
      lat: item.lat ? String(item.lat) : '',
      lng: item.lng ? String(item.lng) : '',
      phone: item.phone || '',
      website_url: item.website_url || '',
      is_active: item.is_active ?? true,
      facility_type: item.clinics.facility_type || 'Biro Psikologi',
      bpjs_accepted: item.clinics.bpjs_accepted ?? false,
      emergency_available: item.clinics.emergency_available ?? false,
      operating_hours_text: hoursString,
      before_visit_notes:
        Array.isArray(item.clinics.before_visit_notes) &&
        item.clinics.before_visit_notes.length > 0
          ? item.clinics.before_visit_notes
          : DEFAULT_BEFORE_VISIT.map((v) => ({ ...v })),
    });

    const mappedOfferings: Record<string, ClinicOfferingInput> = {};
    (item.clinics.clinic_service_offerings || []).forEach((off: any) => {
      mappedOfferings[off.service_id] = {
        service_id: off.service_id,
        price_min: off.price_min !== null ? String(off.price_min) : '0',
        price_max: off.price_max !== null ? String(off.price_max) : '0',
        is_active: off.is_active ?? true,
      };
    });
    setSelectedOfferings(mappedOfferings);
    setIsClinicModalOpen(true);
  }

  async function handleSaveClinic(e: React.FormEvent) {
    e.preventDefault();
    const locationPayload = {
      location_type: 'clinic',
      name: clinicForm.name,
      city: clinicForm.city,
      district: clinicForm.district || null,
      address: clinicForm.address,
      image_url: clinicForm.image_url.trim() || null,
      lat: clinicForm.lat ? parseFloat(clinicForm.lat) : null,
      lng: clinicForm.lng ? parseFloat(clinicForm.lng) : null,
      phone: clinicForm.phone || null,
      website_url: clinicForm.website_url || null,
      source: 'curated_team',
      is_active: clinicForm.is_active,
    };

    const clinicDetailPayload = {
      facility_type: clinicForm.facility_type,
      bpjs_accepted: clinicForm.bpjs_accepted,
      emergency_available: clinicForm.emergency_available,
      operating_hours: { jadwal: clinicForm.operating_hours_text },
      before_visit_notes: clinicForm.before_visit_notes
        .map((n) => ({
          title: n.title.trim(),
          description: n.description.trim(),
        }))
        .filter((n) => n.title || n.description),
    };

    let targetLocationId = editingClinicId;

    if (editingClinicId) {
      const { error: locErr } = await supabase
        .from('locations')
        .update(locationPayload)
        .eq('id', editingClinicId);

      if (locErr) {
        alert('Gagal memperbarui lokasi klinik: ' + locErr.message);
        return;
      }

      const { error: clinicErr } = await supabase
        .from('clinics')
        .update(clinicDetailPayload)
        .eq('location_id', editingClinicId);

      if (clinicErr) {
        alert('Gagal memperbarui detail klinik: ' + clinicErr.message);
        return;
      }
    } else {
      const { data: insertedLoc, error } = await supabase
        .from('locations')
        .insert(locationPayload)
        .select('id')
        .single();

      if (error || !insertedLoc) {
        alert('Gagal menyimpan lokasi klinik: ' + error?.message);
        return;
      }
      targetLocationId = insertedLoc.id;

      const { error: clinicErr } = await supabase.from('clinics').insert({
        location_id: targetLocationId,
        ...clinicDetailPayload,
      });

      if (clinicErr) {
        await supabase.from('locations').delete().eq('id', targetLocationId);
        alert('Gagal menyimpan detail klinik: ' + clinicErr.message);
        return;
      }
    }

    if (targetLocationId) {
      await supabase
        .from('clinic_service_offerings')
        .delete()
        .eq('clinic_id', targetLocationId);

      const offeringsToInsert = Object.values(selectedOfferings).map((off) => ({
        clinic_id: targetLocationId,
        service_id: off.service_id,
        price_min: off.price_min !== '' ? Number(off.price_min) : null,
        price_max: off.price_max !== '' ? Number(off.price_max) : null,
        is_active: true,
        last_verified_at: new Date().toISOString(),
      }));

      if (offeringsToInsert.length > 0) {
        await supabase
          .from('clinic_service_offerings')
          .insert(offeringsToInsert);
      }
    }

    setIsClinicModalOpen(false);
    await fetchAllData();
  }

  // ==========================================
  // HANDLER CRUD TEMPAT TENANG
  // ==========================================
  function openCreateQuiet() {
    setEditingQuietId(null);
    setQuietForm({
      name: '',
      city: 'Kota Semarang',
      district: '',
      address: '',
      image_url: '',
      lat: '',
      lng: '',
      phone: '',
      website_url: '',
      is_active: true,
      place_category: 'Taman Kota',
      ambiance_tags: 'Rindang, Tenang, Angin Sepoi',
      noise_level: 'low',
      entry_fee_min: '0',
      entry_fee_max: '0',
      entry_fee_label: 'Gratis',
      best_visit_time: 'Pagi (06.30 - 09.00) atau Sore (16.00 - 17.30)',
      visit_tips: DEFAULT_VISIT_TIPS,
    });
    setIsQuietModalOpen(true);
  }

  function openEditQuiet(item: any) {
    setEditingQuietId(item.id);
    const qp = item.quiet_places;
    setQuietForm({
      name: item.name || '',
      city: item.city || 'Kota Semarang',
      district: item.district || '',
      address: item.address || '',
      image_url: item.image_url || '',
      lat: item.lat ? String(item.lat) : '',
      lng: item.lng ? String(item.lng) : '',
      phone: item.phone || '',
      website_url: item.website_url || '',
      is_active: item.is_active ?? true,
      place_category: qp.place_category || 'Taman Kota',
      ambiance_tags: Array.isArray(qp.ambiance_tags)
        ? qp.ambiance_tags.join(', ')
        : '',
      noise_level: qp.noise_level || 'low',
      entry_fee_min: qp.entry_fee_min !== null ? String(qp.entry_fee_min) : '0',
      entry_fee_max: qp.entry_fee_max !== null ? String(qp.entry_fee_max) : '0',
      entry_fee_label: qp.entry_fee_label || '',
      best_visit_time: qp.best_visit_time || '',
      visit_tips: Array.isArray(qp.visit_tips) ? qp.visit_tips.join('\n') : '',
    });
    setIsQuietModalOpen(true);
  }

  async function handleSaveQuiet(e: React.FormEvent) {
    e.preventDefault();

    const parsedLat =
      quietForm.lat.trim() !== '' ? parseFloat(quietForm.lat) : null;
    const parsedLng =
      quietForm.lng.trim() !== '' ? parseFloat(quietForm.lng) : null;

    if (
      (quietForm.lat.trim() !== '' && Number.isNaN(parsedLat)) ||
      (quietForm.lng.trim() !== '' && Number.isNaN(parsedLng))
    ) {
      alert(
        'Format Latitude atau Longitude tidak valid. Gunakan angka desimal, contoh: -7.0512'
      );
      return;
    }

    const locationPayload = {
      location_type: 'quiet_place',
      name: quietForm.name.trim(),
      city: quietForm.city.trim(),
      district: quietForm.district.trim() || null,
      address: quietForm.address.trim(),
      image_url: quietForm.image_url.trim() || null,
      lat: parsedLat,
      lng: parsedLng,
      phone: quietForm.phone.trim() || null,
      website_url: quietForm.website_url.trim() || null,
      source: 'curated_team',
      is_active: quietForm.is_active,
    };

    const tagsArray = quietForm.ambiance_tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const tipsArray = quietForm.visit_tips
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);

    const quietDetailPayload = {
      place_category: quietForm.place_category,
      ambiance_tags: tagsArray,
      noise_level: quietForm.noise_level,
      entry_fee_min:
        quietForm.entry_fee_min !== '' ? Number(quietForm.entry_fee_min) : 0,
      entry_fee_max:
        quietForm.entry_fee_max !== '' ? Number(quietForm.entry_fee_max) : 0,
      entry_fee_label: quietForm.entry_fee_label.trim() || null,
      best_visit_time: quietForm.best_visit_time.trim() || null,
      visit_tips: tipsArray,
      last_verified_at: new Date().toISOString(),
    };

    if (editingQuietId) {
      const { error: locErr } = await supabase
        .from('locations')
        .update(locationPayload)
        .eq('id', editingQuietId);

      if (locErr) {
        alert('Gagal memperbarui lokasi tempat tenang: ' + locErr.message);
        return;
      }

      const { error: qpErr } = await supabase
        .from('quiet_places')
        .update(quietDetailPayload)
        .eq('location_id', editingQuietId);

      if (qpErr) {
        alert('Gagal memperbarui detail tempat tenang: ' + qpErr.message);
        return;
      }
    } else {
      const { data: insertedLoc, error: locErr } = await supabase
        .from('locations')
        .insert(locationPayload)
        .select('id')
        .single();

      if (locErr || !insertedLoc) {
        alert(
          'Gagal menyimpan lokasi tempat tenang: ' +
            (locErr?.message || 'Data tidak dikembalikan')
        );
        return;
      }

      const { error: qpErr } = await supabase.from('quiet_places').insert({
        location_id: insertedLoc.id,
        ...quietDetailPayload,
      });

      if (qpErr) {
        await supabase.from('locations').delete().eq('id', insertedLoc.id);
        alert('Gagal menyimpan detail tempat tenang: ' + qpErr.message);
        return;
      }
    }

    setIsQuietModalOpen(false);
    await fetchAllData();
  }

  // ==========================================
  // HANDLER TOGGLE AKTIF & HAPUS LOKASI
  // ==========================================
  async function handleToggleActive(id: string, currentStatus: boolean) {
    await supabase
      .from('locations')
      .update({ is_active: !currentStatus })
      .eq('id', id);
    await fetchAllData();
  }

  async function handleDeleteLocation(id: string, name: string) {
    if (
      !confirm(
        `Yakin ingin menghapus "${name}" secara permanen? (Gunakan tombol Nonaktifkan jika hanya tutup sementara)`
      )
    ) {
      return;
    }
    await supabase.from('locations').delete().eq('id', id);
    await fetchAllData();
  }

  // ==========================================
  // HANDLER MASTER KATALOG LAYANAN
  // ==========================================
  async function handleSaveService(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      code: serviceForm.code.toUpperCase().replace(/\s+/g, '_'),
      name: serviceForm.name,
      description: serviceForm.description || null,
    };

    if (editingService) {
      await supabase
        .from('service_catalog')
        .update(payload)
        .eq('id', editingService.id);
    } else {
      await supabase.from('service_catalog').insert(payload);
    }

    setIsServiceModalOpen(false);
    await fetchAllData();
  }

  // ==========================================
  // FILTERED LISTS PER TAB
  // ==========================================
  const filteredClinics = useMemo(() => {
    return clinics.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(clinicSearch.toLowerCase()) ||
        (c.district || '').toLowerCase().includes(clinicSearch.toLowerCase()) ||
        (c.city || '').toLowerCase().includes(clinicSearch.toLowerCase()) ||
        (c.address || '').toLowerCase().includes(clinicSearch.toLowerCase());

      if (!matchesSearch) return false;
      if (
        clinicCityFilter !== 'all' &&
        (c.city || '').trim() !== clinicCityFilter
      )
        return false;
      if (
        clinicTypeFilter !== 'all' &&
        c.clinics?.facility_type !== clinicTypeFilter
      )
        return false;
      if (clinicStatusFilter === 'active' && !c.is_active) return false;
      if (clinicStatusFilter === 'inactive' && c.is_active) return false;
      if (clinicOnlyBpjs && !c.clinics?.bpjs_accepted) return false;
      if (clinicOnlyEmergency && !c.clinics?.emergency_available) return false;
      return true;
    });
  }, [
    clinics,
    clinicSearch,
    clinicCityFilter,
    clinicTypeFilter,
    clinicStatusFilter,
    clinicOnlyBpjs,
    clinicOnlyEmergency,
  ]);

  const filteredQuiet = useMemo(() => {
    return quietPlaces.filter((q) => {
      const matchesSearch =
        q.name.toLowerCase().includes(quietSearch.toLowerCase()) ||
        (q.district || '').toLowerCase().includes(quietSearch.toLowerCase()) ||
        (q.city || '').toLowerCase().includes(quietSearch.toLowerCase()) ||
        (q.address || '').toLowerCase().includes(quietSearch.toLowerCase());

      if (!matchesSearch) return false;
      if (
        quietCityFilter !== 'all' &&
        (q.city || '').trim() !== quietCityFilter
      )
        return false;
      if (
        quietCategoryFilter !== 'all' &&
        q.quiet_places?.place_category !== quietCategoryFilter
      )
        return false;
      if (
        quietNoiseFilter !== 'all' &&
        q.quiet_places?.noise_level !== quietNoiseFilter
      )
        return false;
      if (quietStatusFilter === 'active' && !q.is_active) return false;
      if (quietStatusFilter === 'inactive' && q.is_active) return false;
      return true;
    });
  }, [
    quietPlaces,
    quietSearch,
    quietCityFilter,
    quietCategoryFilter,
    quietNoiseFilter,
    quietStatusFilter,
  ]);

  const filteredServices = useMemo(() => {
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        s.code.toLowerCase().includes(serviceSearch.toLowerCase()) ||
        (s.description || '').toLowerCase().includes(serviceSearch.toLowerCase())
    );
  }, [services, serviceSearch]);

  // ==========================================
  // TAMPILAN AKSES DITOLAK / LOADING
  // ==========================================
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center px-4 text-sm text-[#5C534A]">
        Memverifikasi akses Admin LelahKah...
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center px-4">
        <div className="max-w-lg w-full p-8 rounded-3xl bg-[#FAF7F2] border border-[#E5DEC9] text-center">
          <AlertCircle className="w-10 h-10 text-[#B64918] mx-auto mb-3" />
          <h1 className="font-serif text-2xl text-[#2C241E]">
            Akses Khusus Kurator & Admin
          </h1>
          <p className="text-sm text-[#5C534A] mt-2">
            Halaman ini hanya dapat diakses oleh akun dengan peran{' '}
            <code className="bg-[#E7DEC8] px-1.5 py-0.5 rounded">admin</code>.
          </p>
        </div>
      </div>
    );
  }

  const sidebarItems: {
    id: AdminMenu;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard & Grafik',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'clinics',
      label: 'Daftar Klinik',
      icon: <Building2 className="w-4 h-4" />,
      badge: clinics.length,
    },
    {
      id: 'quiet_places',
      label: 'Tempat Tenang',
      icon: <Trees className="w-4 h-4" />,
      badge: quietPlaces.length,
    },
    {
      id: 'services',
      label: 'Katalog Layanan',
      icon: <Layers className="w-4 h-4" />,
      badge: services.length,
    },
  ];

  const handleSelectMenu = (menu: AdminMenu) => {
    setActiveMenu(menu);
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#2A1D18]">
      <div className="max-w-[1440px] mx-auto px-4 md:px-10 lg:px-14 py-6 md:py-8">
        {/* Header Bar Mobile */}
        <div className="lg:hidden mb-4 flex items-center justify-between bg-[#FAF7F2] border border-[#E5DEC9] px-4 py-3 rounded-2xl">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Logo LelahKah"
              className="h-7 w-auto object-contain"
            />
            <span className="text-xs font-semibold text-[#B64918]">
              Panel Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2C241E] text-white text-xs font-medium cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            Menu
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* ========================================== */}
          {/* SIDEBAR NAVIGATION                         */}
          {/* ========================================== */}
          <aside
            className={`${
              isMobileSidebarOpen ? 'block' : 'hidden'
            } lg:block w-full lg:w-64 shrink-0 bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl p-4 shadow-xs lg:sticky lg:top-6`}
          >
            <div className="px-3 py-3 border-b border-[#E5DEC9] mb-3">
              <img
                src="/logo.png"
                alt="Logo LelahKah"
                className="h-8 w-auto object-contain mb-3"
              />
              <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#B64918]/10 text-[#B64918]">
                Kurator & Admin
              </span>
              <h2 className="font-serif text-xl text-[#2C241E] mt-1.5">
                Panel Kendali
              </h2>
            </div>

            <nav className="space-y-1.5">
              {sidebarItems.map((item) => {
                const isActive = activeMenu === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMenu(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#B64918] text-white shadow-xs'
                        : 'text-[#4A4138] hover:bg-[#F0E8DA]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#E7DEC8] text-[#5C4D46]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 pt-4 border-t border-[#E5DEC9] space-y-2">
              <p className="px-2 text-[11px] font-semibold text-[#6E5D55] uppercase tracking-wider">
                Aksi Cepat
              </p>
              <button
                type="button"
                onClick={openCreateClinic}
                className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#2C241E] hover:bg-[#46382E] text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Klinik
              </button>
              <button
                type="button"
                onClick={openCreateQuiet}
                className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EFE6D6] hover:bg-[#E4D7C1] text-[#2C241E] text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Tempat Tenang
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E5DEC9] space-y-2">
              <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-[#5C4D46]">
                <User className="w-3.5 h-3.5 text-[#B64918] shrink-0" />
                <span className="truncate font-medium">{adminName}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-[#9E3223] hover:bg-[#FCEAE6] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          </aside>

          {/* ========================================== */}
          {/* KONTEN UTAMA KANAN                         */}
          {/* ========================================== */}
          <main className="flex-1 w-full min-w-0">
            {/* MENU 1: DASHBOARD & GRAFIK */}
            {activeMenu === 'dashboard' && (
              <div className="space-y-6">
                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl p-6 md:p-8">
                  <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#B64918]/10 text-[#B64918] mb-2">
                    Ringkasan Ekosistem
                  </span>
                  <h1 className="font-serif text-3xl md:text-4xl text-[#2C241E]">
                    Dashboard Analitik LelahKah
                  </h1>
                  <p className="text-sm text-[#5C534A] mt-1">
                    Pantau pertumbuhan pengguna, persebaran layanan kesehatan
                    mental, dan titik ruang tenang di berbagai kota.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5C534A]">
                        Total Pengguna
                      </span>
                      <span className="p-2 rounded-xl bg-[#EFE6D6] text-[#B64918]">
                        <Users className="w-4 h-4" />
                      </span>
                    </div>
                    <p className="font-serif text-3xl text-[#2C241E] mt-3">
                      {totalUsers}
                    </p>
                    <p className="text-[11px] text-[#6E5D55] mt-1">
                      Akun terdaftar di platform
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5C534A]">
                        Klinik Terdaftar
                      </span>
                      <span className="p-2 rounded-xl bg-[#EFE6D6] text-[#B64918]">
                        <Building2 className="w-4 h-4" />
                      </span>
                    </div>
                    <p className="font-serif text-3xl text-[#B64918] mt-3">
                      {clinics.length}
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-1">
                      {analytics.activeClinicsCount} klinik berstatus aktif
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#5C534A]">
                        Tempat Tenang
                      </span>
                      <span className="p-2 rounded-xl bg-[#EFE6D6] text-[#74815F]">
                        <Trees className="w-4 h-4" />
                      </span>
                    </div>
                    <p className="font-serif text-3xl text-[#74815F] mt-3">
                      {quietPlaces.length}
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-1">
                      {analytics.activeQuietCount} tempat berstatus aktif
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  <div className="xl:col-span-2 p-6 rounded-3xl bg-[#FAF7F2] border border-[#E5DEC9]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                      <div>
                        <h3 className="font-serif text-xl text-[#2C241E] flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#B64918]" />
                          Sebaran Klinik & Tempat Tenang per Kota/Kabupaten
                        </h3>
                        <p className="text-xs text-[#5C534A] mt-0.5">
                          Perbandingan jumlah fasilitas terdaftar di setiap
                          wilayah
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-[11px]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#B64918]" />
                          Klinik
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#74815F]" />
                          Tempat Tenang
                        </span>
                      </div>
                    </div>

                    {analytics.cityDistribution.length === 0 ? (
                      <p className="text-xs text-[#6E5D55] py-8 text-center">
                        Belum ada data wilayah terdaftar.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {analytics.cityDistribution.map((item) => {
                          const clinicPct = Math.round(
                            (item.clinics / analytics.maxCityTotal) * 100
                          );
                          const quietPct = Math.round(
                            (item.quietPlaces / analytics.maxCityTotal) * 100
                          );

                          return (
                            <div key={item.city} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#2C241E]">
                                  {item.city}
                                </span>
                                <span className="text-[#5C534A]">
                                  {item.clinics} Klinik • {item.quietPlaces}{' '}
                                  Tempat Tenang ({item.total} Total)
                                </span>
                              </div>
                              <div className="w-full h-4 rounded-full bg-[#EAE2D3] overflow-hidden flex">
                                {item.clinics > 0 && (
                                  <div
                                    style={{ width: `${clinicPct}%` }}
                                    className="bg-[#B64918] h-full transition-all duration-500"
                                    title={`Klinik: ${item.clinics}`}
                                  />
                                )}
                                {item.quietPlaces > 0 && (
                                  <div
                                    style={{ width: `${quietPct}%` }}
                                    className="bg-[#74815F] h-full transition-all duration-500"
                                    title={`Tempat Tenang: ${item.quietPlaces}`}
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="p-6 rounded-3xl bg-[#FAF7F2] border border-[#E5DEC9] flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif text-xl text-[#2C241E] flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#B64918]" />
                        Cakupan Layanan Klinik
                      </h3>
                      <p className="text-xs text-[#5C534A] mt-0.5 mb-5">
                        Ketersediaan BPJS & layanan darurat krisis
                      </p>

                      <div className="space-y-4">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[#2C241E]">
                              Menerima BPJS Kesehatan
                            </span>
                            <span className="font-semibold text-emerald-700">
                              {analytics.bpjsCount} / {clinics.length} (
                              {clinics.length > 0
                                ? Math.round(
                                    (analytics.bpjsCount / clinics.length) * 100
                                  )
                                : 0}
                              %)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-[#EAE2D3] overflow-hidden">
                            <div
                              style={{
                                width: `${
                                  clinics.length > 0
                                    ? (analytics.bpjsCount / clinics.length) *
                                      100
                                    : 0
                                }%`,
                              }}
                              className="h-full bg-emerald-600 rounded-full"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[#2C241E]">
                              Layanan Darurat / IGD 24 Jam
                            </span>
                            <span className="font-semibold text-rose-700">
                              {analytics.emergencyCount} / {clinics.length} (
                              {clinics.length > 0
                                ? Math.round(
                                    (analytics.emergencyCount /
                                      clinics.length) *
                                      100
                                  )
                                : 0}
                              %)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-[#EAE2D3] overflow-hidden">
                            <div
                              style={{
                                width: `${
                                  clinics.length > 0
                                    ? (analytics.emergencyCount /
                                        clinics.length) *
                                      100
                                    : 0
                                }%`,
                              }}
                              className="h-full bg-rose-600 rounded-full"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[#E5DEC9]">
                      <p className="text-xs font-semibold text-[#5C534A] mb-2.5">
                        Jenis Fasilitas Terdaftar
                      </p>
                      <div className="space-y-2">
                        {analytics.facilityDistribution.map((f) => (
                          <div
                            key={f.label}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="text-[#4A4138]">{f.label}</span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EFE6D6] font-semibold text-[#2C241E]">
                              {f.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-6 rounded-3xl bg-[#FAF7F2] border border-[#E5DEC9]">
                  <h3 className="font-serif text-xl text-[#2C241E] flex items-center gap-2">
                    <Trees className="w-4 h-4 text-[#74815F]" />
                    Kategori Tempat Tenang
                  </h3>
                  <p className="text-xs text-[#5C534A] mt-0.5 mb-5">
                    Proporsi ruang publik dan ruang refleksi yang dikurasi
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    {analytics.categoryDistribution.map((cat) => {
                      const pct =
                        quietPlaces.length > 0
                          ? Math.round((cat.count / quietPlaces.length) * 100)
                          : 0;
                      return (
                        <div key={cat.label}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[#2C241E]">
                              {cat.label}
                            </span>
                            <span className="text-[#5C534A]">
                              {cat.count} tempat ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-[#EAE2D3] overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-[#74815F] rounded-full"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* MENU 2: DAFTAR KLINIK */}
            {activeMenu === 'clinics' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl p-6">
                  <div>
                    <h1 className="font-serif text-3xl text-[#2C241E]">
                      Daftar Klinik ({filteredClinics.length})
                    </h1>
                    <p className="text-xs text-[#5C534A] mt-1">
                      Kelola fasilitas psikolog, psikiater, rumah sakit jiwa,
                      dan layanan BPJS.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openCreateClinic}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2C241E] hover:bg-[#B64918] text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Klinik
                  </button>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl p-4 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="relative md:col-span-2">
                      <Search className="w-4 h-4 text-[#5C534A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Cari nama klinik, alamat, atau kecamatan..."
                        value={clinicSearch}
                        onChange={(e) => setClinicSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918]"
                      />
                    </div>

                    <div className="relative">
                      <Filter className="w-3.5 h-3.5 text-[#5C534A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={clinicCityFilter}
                        onChange={(e) => setClinicCityFilter(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                      >
                        <option value="all">Semua Kota / Kabupaten</option>
                        {clinicCities.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                    </div>

                    <select
                      value={clinicTypeFilter}
                      onChange={(e) => setClinicTypeFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                    >
                      <option value="all">Semua Jenis Fasilitas</option>
                      {clinicTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={clinicStatusFilter}
                        onChange={(e) => setClinicStatusFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                      >
                        <option value="all">Semua Status</option>
                        <option value="active">Status: Aktif</option>
                        <option value="inactive">Status: Nonaktif</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setClinicOnlyBpjs(!clinicOnlyBpjs)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          clinicOnlyBpjs
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-[#4A4138] border-[#DED5C3] hover:border-emerald-700'
                        }`}
                      >
                        Menerima BPJS
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setClinicOnlyEmergency(!clinicOnlyEmergency)
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          clinicOnlyEmergency
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-white text-[#4A4138] border-[#DED5C3] hover:border-rose-700'
                        }`}
                      >
                        IGD 24 Jam
                      </button>
                    </div>

                    {(clinicSearch ||
                      clinicCityFilter !== 'all' ||
                      clinicTypeFilter !== 'all' ||
                      clinicStatusFilter !== 'all' ||
                      clinicOnlyBpjs ||
                      clinicOnlyEmergency) && (
                      <button
                        type="button"
                        onClick={() => {
                          setClinicSearch('');
                          setClinicCityFilter('all');
                          setClinicTypeFilter('all');
                          setClinicStatusFilter('all');
                          setClinicOnlyBpjs(false);
                          setClinicOnlyEmergency(false);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#B64918] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Filter
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E5DEC9] text-xs text-[#5C534A]">
                          <th className="p-4 font-semibold">
                            Nama Klinik & Jenis
                          </th>
                          <th className="p-4 font-semibold">Wilayah</th>
                          <th className="p-4 font-semibold">Atribut</th>
                          <th className="p-4 font-semibold">Layanan</th>
                          <th className="p-4 font-semibold">Status</th>
                          <th className="p-4 font-semibold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DEC9] text-sm">
                        {filteredClinics.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="p-8 text-center text-xs text-[#6E5D55]"
                            >
                              Tidak ada data klinik yang sesuai dengan pencarian
                              atau filter yang dipilih.
                            </td>
                          </tr>
                        ) : (
                          filteredClinics.map((item) => (
                            <tr key={item.id} className="hover:bg-[#F4EFE6]/50">
                              <td className="p-4">
                                <p className="font-semibold text-[#2C241E]">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#6B4E35]">
                                  {item.clinics.facility_type}
                                </p>
                              </td>
                              <td className="p-4 text-xs text-[#4A4138]">
                                <p className="font-medium">{item.city}</p>
                                {item.district && (
                                  <p className="text-[#6E5D55]">
                                    Kec. {item.district}
                                  </p>
                                )}
                              </td>
                              <td className="p-4">
                                <div className="flex flex-wrap gap-1">
                                  {item.clinics.bpjs_accepted && (
                                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-100 text-emerald-800">
                                      BPJS
                                    </span>
                                  )}
                                  {item.clinics.emergency_available && (
                                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-rose-100 text-rose-800">
                                      IGD 24J
                                    </span>
                                  )}
                                  {!item.clinics.bpjs_accepted &&
                                    !item.clinics.emergency_available && (
                                      <span className="text-xs text-[#8A7D72]">
                                        Reguler
                                      </span>
                                    )}
                                </div>
                              </td>
                              <td className="p-4 text-xs text-[#5C534A]">
                                {item.clinics.clinic_service_offerings
                                  ?.length || 0}{' '}
                                layanan
                              </td>
                              <td className="p-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleActive(item.id, item.is_active)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                                    item.is_active
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-stone-200 text-stone-600'
                                  }`}
                                >
                                  <Power className="w-3 h-3" />
                                  {item.is_active ? 'Aktif' : 'Nonaktif'}
                                </button>
                              </td>
                              <td className="p-4 text-right space-x-1">
                                <button
                                  type="button"
                                  onClick={() => openEditClinic(item)}
                                  className="p-2 rounded-lg hover:bg-[#E7DEC8] text-[#4A4138] cursor-pointer"
                                  title="Edit Klinik"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteLocation(item.id, item.name)
                                  }
                                  className="p-2 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer"
                                  title="Hapus Permanen"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* MENU 3: TEMPAT TENANG */}
            {activeMenu === 'quiet_places' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl p-6">
                  <div>
                    <h1 className="font-serif text-3xl text-[#2C241E]">
                      Daftar Tempat Tenang ({filteredQuiet.length})
                    </h1>
                    <p className="text-xs text-[#5C534A] mt-1">
                      Kelola rekomendasi taman kota, perpustakaan, hutan kota,
                      dan ruang nyaman untuk menenangkan pikiran.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openCreateQuiet}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2C241E] hover:bg-[#B64918] text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Tempat Tenang
                  </button>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl p-4 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="relative md:col-span-2">
                      <Search className="w-4 h-4 text-[#5C534A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Cari nama tempat tenang, alamat, atau kecamatan..."
                        value={quietSearch}
                        onChange={(e) => setQuietSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918]"
                      />
                    </div>

                    <div className="relative">
                      <Filter className="w-3.5 h-3.5 text-[#5C534A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={quietCityFilter}
                        onChange={(e) => setQuietCityFilter(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                      >
                        <option value="all">Semua Kota / Kabupaten</option>
                        {quietCities.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                    </div>

                    <select
                      value={quietCategoryFilter}
                      onChange={(e) => setQuietCategoryFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                    >
                      <option value="all">Semua Kategori</option>
                      {quietCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={quietNoiseFilter}
                        onChange={(e) => setQuietNoiseFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                      >
                        <option value="all">Semua Tingkat Kebisingan</option>
                        <option value="very_low">Sangat Hening</option>
                        <option value="low">Tenang</option>
                        <option value="moderate">Sedang</option>
                      </select>

                      <select
                        value={quietStatusFilter}
                        onChange={(e) => setQuietStatusFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918] cursor-pointer"
                      >
                        <option value="all">Semua Status</option>
                        <option value="active">Status: Aktif</option>
                        <option value="inactive">Status: Nonaktif</option>
                      </select>
                    </div>

                    {(quietSearch ||
                      quietCityFilter !== 'all' ||
                      quietCategoryFilter !== 'all' ||
                      quietNoiseFilter !== 'all' ||
                      quietStatusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuietSearch('');
                          setQuietCityFilter('all');
                          setQuietCategoryFilter('all');
                          setQuietNoiseFilter('all');
                          setQuietStatusFilter('all');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#B64918] hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Filter
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E5DEC9] text-xs text-[#5C534A]">
                          <th className="p-4 font-semibold">
                            Nama Tempat & Kategori
                          </th>
                          <th className="p-4 font-semibold">Wilayah</th>
                          <th className="p-4 font-semibold">
                            Suasana & Kebisingan
                          </th>
                          <th className="p-4 font-semibold">Waktu Terbaik</th>
                          <th className="p-4 font-semibold">Status</th>
                          <th className="p-4 font-semibold text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DEC9] text-sm">
                        {filteredQuiet.length === 0 ? (
                          <tr>
                            <td
                              colSpan={6}
                              className="p-8 text-center text-xs text-[#6E5D55]"
                            >
                              Tidak ada tempat tenang yang sesuai dengan
                              pencarian atau filter yang dipilih.
                            </td>
                          </tr>
                        ) : (
                          filteredQuiet.map((item) => (
                            <tr key={item.id} className="hover:bg-[#F4EFE6]/50">
                              <td className="p-4">
                                <p className="font-semibold text-[#2C241E]">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#6B4E35]">
                                  {item.quiet_places.place_category}
                                </p>
                              </td>
                              <td className="p-4 text-xs text-[#4A4138]">
                                <p className="font-medium">{item.city}</p>
                                {item.district && (
                                  <p className="text-[#6E5D55]">
                                    Kec. {item.district}
                                  </p>
                                )}
                              </td>
                              <td className="p-4 text-xs">
                                <span className="px-2.5 py-0.5 rounded-full bg-[#E7DEC8] text-[#6B4E35]">
                                  {NOISE_LABELS[
                                    item.quiet_places.noise_level
                                  ] || item.quiet_places.noise_level}
                                </span>
                              </td>
                              <td className="p-4 text-xs text-[#5C534A]">
                                {item.quiet_places.best_visit_time || '-'}
                              </td>
                              <td className="p-4">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleActive(item.id, item.is_active)
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                                    item.is_active
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-stone-200 text-stone-600'
                                  }`}
                                >
                                  <Power className="w-3 h-3" />
                                  {item.is_active ? 'Aktif' : 'Nonaktif'}
                                </button>
                              </td>
                              <td className="p-4 text-right space-x-1">
                                <button
                                  type="button"
                                  onClick={() => openEditQuiet(item)}
                                  className="p-2 rounded-lg hover:bg-[#E7DEC8] text-[#4A4138] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteLocation(item.id, item.name)
                                  }
                                  className="p-2 rounded-lg hover:bg-rose-100 text-rose-700 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* MENU 4: KATALOG LAYANAN */}
            {activeMenu === 'services' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl p-6">
                  <div>
                    <h1 className="font-serif text-3xl text-[#2C241E]">
                      Katalog Layanan ({filteredServices.length})
                    </h1>
                    <p className="text-xs text-[#5C534A] mt-1">
                      Master jenis layanan konseling dan psikoterapi yang
                      dapat ditautkan ke tiap klinik.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingService(null);
                      setServiceForm({ code: '', name: '', description: '' });
                      setIsServiceModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2C241E] hover:bg-[#B64918] text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Layanan
                  </button>
                </div>

                <div className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-2xl p-4">
                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-[#5C534A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari nama atau kode layanan..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white border border-[#DED5C3] focus:outline-none focus:border-[#B64918]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredServices.map((srv) => (
                    <div
                      key={srv.id}
                      className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] flex items-start justify-between gap-4"
                    >
                      <div>
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#E7DEC8] text-[#6B4E35]">
                          {srv.code}
                        </span>
                        <h3 className="font-semibold text-base text-[#2C241E] mt-1.5">
                          {srv.name}
                        </h3>
                        <p className="text-xs text-[#5C534A] mt-1 leading-relaxed">
                          {srv.description || 'Belum ada deskripsi layanan.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingService(srv);
                          setServiceForm({
                            code: srv.code,
                            name: srv.name,
                            description: srv.description || '',
                          });
                          setIsServiceModalOpen(true);
                        }}
                        className="p-2 rounded-lg hover:bg-[#E7DEC8] text-[#4A4138] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* ========================================== */}
        {/* MODAL FORM TAMBAH / EDIT KLINIK            */}
        {/* ========================================== */}
        {isClinicModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveClinic}
              className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-3">
                <h2 className="font-serif text-2xl text-[#B64918]">
                  {editingClinicId ? 'Edit Data Klinik' : 'Tambah Klinik Baru'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsClinicModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1">
                    Nama Klinik *
                  </label>
                  <input
                    required
                    value={clinicForm.name}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, name: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Jenis Fasilitas *
                  </label>
                  <select
                    value={clinicForm.facility_type}
                    onChange={(e) =>
                      setClinicForm({
                        ...clinicForm,
                        facility_type: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  >
                    <option>Biro Psikologi</option>
                    <option>Rumah Sakit Jiwa</option>
                    <option>Rumah Sakit Umum</option>
                    <option>Rumah Sakit Swasta</option>
                    <option>Puskesmas</option>
                    <option>Klinik Kampus & Umum</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Kota / Kabupaten *
                  </label>
                  <input
                    required
                    placeholder="Contoh: Kota Semarang / Kabupaten Magelang"
                    value={clinicForm.city}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, city: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Kecamatan</label>
                  <input
                    placeholder="Contoh: Tembalang"
                    value={clinicForm.district}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, district: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold block mb-1">
                    Alamat Lengkap *
                  </label>
                  <input
                    required
                    value={clinicForm.address}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, address: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <PhotoInput
                  label="Foto Klinik"
                  value={clinicForm.image_url}
                  onChange={(value) =>
                    setClinicForm((prev) => ({ ...prev, image_url: value }))
                  }
                />
                <div>
                  <label className="font-semibold block mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="-7.0051"
                    value={clinicForm.lat}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, lat: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="110.4632"
                    value={clinicForm.lng}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, lng: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    value={clinicForm.phone}
                    onChange={(e) =>
                      setClinicForm({ ...clinicForm, phone: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Jam Operasional
                  </label>
                  <input
                    value={clinicForm.operating_hours_text}
                    onChange={(e) =>
                      setClinicForm({
                        ...clinicForm,
                        operating_hours_text: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clinicForm.bpjs_accepted}
                    onChange={(e) =>
                      setClinicForm({
                        ...clinicForm,
                        bpjs_accepted: e.target.checked,
                      })
                    }
                  />
                  <span className="font-medium">Menerima BPJS Kesehatan</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clinicForm.emergency_available}
                    onChange={(e) =>
                      setClinicForm({
                        ...clinicForm,
                        emergency_available: e.target.checked,
                      })
                    }
                  />
                  <span className="font-medium">
                    Tersedia Layanan Darurat / IGD
                  </span>
                </label>
              </div>

              <div className="pt-3 border-t border-[#E5DEC9]">
                <p className="text-xs font-semibold mb-2">
                  Layanan & Estimasi Tarif (Rp):
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {services.map((srv) => {
                    const checked = Boolean(selectedOfferings[srv.id]);
                    return (
                      <div
                        key={srv.id}
                        className="p-3 rounded-xl bg-white border border-[#DED5C3] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = { ...selectedOfferings };
                              if (e.target.checked) {
                                next[srv.id] = {
                                  service_id: srv.id,
                                  price_min: '0',
                                  price_max: '0',
                                  is_active: true,
                                };
                              } else {
                                delete next[srv.id];
                              }
                              setSelectedOfferings(next);
                            }}
                          />
                          <span>{srv.name}</span>
                        </label>

                        {checked && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              placeholder="Min"
                              value={selectedOfferings[srv.id]?.price_min}
                              onChange={(e) =>
                                setSelectedOfferings({
                                  ...selectedOfferings,
                                  [srv.id]: {
                                    ...selectedOfferings[srv.id],
                                    price_min: e.target.value,
                                  },
                                })
                              }
                              className="w-24 p-1.5 rounded-lg border border-[#DED5C3]"
                            />
                            <span>-</span>
                            <input
                              type="number"
                              placeholder="Max"
                              value={selectedOfferings[srv.id]?.price_max}
                              onChange={(e) =>
                                setSelectedOfferings({
                                  ...selectedOfferings,
                                  [srv.id]: {
                                    ...selectedOfferings[srv.id],
                                    price_max: e.target.value,
                                  },
                                })
                              }
                              className="w-24 p-1.5 rounded-lg border border-[#DED5C3]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Input Bagian: Sebelum Datang */}
              <div className="pt-3 border-t border-[#E5DEC9] space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">
                    Panduan Sebelum Datang
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setClinicForm({
                        ...clinicForm,
                        before_visit_notes: [
                          ...clinicForm.before_visit_notes,
                          { title: '', description: '' },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B64918] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Tambah Poin
                  </button>
                </div>

                <div className="space-y-2">
                  {clinicForm.before_visit_notes.map((note, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white border border-[#DED5C3] space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          placeholder={`Judul kartu ${idx + 1} (contoh: Siapkan Identitas)`}
                          value={note.title}
                          onChange={(e) => {
                            const next = [...clinicForm.before_visit_notes];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setClinicForm({
                              ...clinicForm,
                              before_visit_notes: next,
                            });
                          }}
                          className="w-full p-2 rounded-lg border border-[#DED5C3] font-medium"
                        />
                        {clinicForm.before_visit_notes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = clinicForm.before_visit_notes.filter(
                                (_, i) => i !== idx
                              );
                              setClinicForm({
                                ...clinicForm,
                                before_visit_notes: next,
                              });
                            }}
                            className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer"
                            title="Hapus poin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Deskripsi singkat..."
                        value={note.description}
                        onChange={(e) => {
                          const next = [...clinicForm.before_visit_notes];
                          next[idx] = {
                            ...next[idx],
                            description: e.target.value,
                          };
                          setClinicForm({
                            ...clinicForm,
                            before_visit_notes: next,
                          });
                        }}
                        className="w-full p-2 rounded-lg border border-[#DED5C3]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsClinicModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs border border-[#DED5C3] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium bg-[#B64918] text-white cursor-pointer"
                >
                  Simpan Klinik
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================== */}
        {/* MODAL FORM TAMBAH / EDIT TEMPAT TENANG     */}
        {/* ========================================== */}
        {isQuietModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveQuiet}
              className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-3">
                <h2 className="font-serif text-2xl text-[#B64918]">
                  {editingQuietId
                    ? 'Edit Tempat Tenang'
                    : 'Tambah Tempat Tenang Baru'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsQuietModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold block mb-1">
                    Nama Tempat *
                  </label>
                  <input
                    required
                    value={quietForm.name}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, name: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Kategori *</label>
                  <select
                    value={quietForm.place_category}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        place_category: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  >
                    <option>Taman Kota</option>
                    <option>Perpustakaan</option>
                    <option>Hutan Kota / Alam</option>
                    <option>Kafe Tenang</option>
                    <option>Ruang Ibadah / Meditasi</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Kota / Kabupaten *
                  </label>
                  <input
                    required
                    placeholder="Contoh: Kota Semarang / Kabupaten Magelang"
                    value={quietForm.city}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, city: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Kecamatan</label>
                  <input
                    value={quietForm.district}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, district: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold block mb-1">
                    Alamat Lengkap *
                  </label>
                  <input
                    required
                    value={quietForm.address}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, address: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <PhotoInput
                  label="Foto Tempat Tenang"
                  value={quietForm.image_url}
                  onChange={(value) =>
                    setQuietForm((prev) => ({ ...prev, image_url: value }))
                  }
                />
                <div>
                  <label className="font-semibold block mb-1">Latitude</label>
                  <input
                    type="number"
                    step="any"
                    value={quietForm.lat}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, lat: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Longitude</label>
                  <input
                    type="number"
                    step="any"
                    value={quietForm.lng}
                    onChange={(e) =>
                      setQuietForm({ ...quietForm, lng: e.target.value })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Tingkat Kebisingan
                  </label>
                  <select
                    value={quietForm.noise_level}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        noise_level: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  >
                    <option value="very_low">Sangat Hening (very_low)</option>
                    <option value="low">Tenang (low)</option>
                    <option value="moderate">Sedang (moderate)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Waktu Terbaik Berkunjung
                  </label>
                  <input
                    value={quietForm.best_visit_time}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        best_visit_time: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Tiket Masuk Min (Rp)
                  </label>
                  <input
                    type="number"
                    value={quietForm.entry_fee_min}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        entry_fee_min: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    Tiket Masuk Max (Rp)
                  </label>
                  <input
                    type="number"
                    value={quietForm.entry_fee_max}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        entry_fee_max: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold block mb-1">
                    Label Tiket Masuk
                  </label>
                  <input
                    placeholder="Contoh: Gratis / Tiket Masuk Terjangkau / Rp 5.000 (Parkir)"
                    value={quietForm.entry_fee_label}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        entry_fee_label: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold block mb-1">
                    Tag Suasana
                  </label>
                  <input
                    placeholder="Rindang, Banyak Bangku, Cocok Membaca"
                    value={quietForm.ambiance_tags}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        ambiance_tags: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold block mb-1">
                    Tips Berkunjung
                  </label>
                  <textarea
                    rows={4}
                    placeholder={
                      'Datang pada pagi hari atau sore menjelang senja...\nSiapkan earphone, jurnal catatan, atau minuman hangat...'
                    }
                    value={quietForm.visit_tips}
                    onChange={(e) =>
                      setQuietForm({
                        ...quietForm,
                        visit_tips: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsQuietModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs border border-[#DED5C3] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-medium bg-[#B64918] text-white cursor-pointer"
                >
                  Simpan Tempat Tenang
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================== */}
        {/* MODAL FORM KATALOG LAYANAN                 */}
        {/* ========================================== */}
        {isServiceModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveService}
              className="bg-[#FAF7F2] border border-[#E5DEC9] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-3">
                <h2 className="font-serif text-xl text-[#B64918]">
                  {editingService ? 'Edit Layanan' : 'Tambah Katalog Layanan'}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  Kode Unik Layanan *
                </label>
                <input
                  required
                  placeholder="KONSELING_DARING"
                  value={serviceForm.code}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, code: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3] uppercase"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">
                  Nama Layanan *
                </label>
                <input
                  required
                  placeholder="Konseling Online / Telekonseling"
                  value={serviceForm.name}
                  onChange={(e) =>
                    setServiceForm({ ...serviceForm, name: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">
                  Deskripsi Layanan
                </label>
                <textarea
                  rows={3}
                  value={serviceForm.description}
                  onChange={(e) =>
                    setServiceForm({
                      ...serviceForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-white border border-[#DED5C3]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsServiceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DED5C3] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-medium bg-[#B64918] text-white cursor-pointer"
                >
                  Simpan Layanan
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}