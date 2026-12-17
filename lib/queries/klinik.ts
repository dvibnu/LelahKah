import { createClient } from '@/lib/supabase/client';

const CLINIC_SELECT_QUERY = `
  id,
  name,
  city,
  district,
  address,
  lat,
  lng,
  phone,
  website_url,
  image_url,
  clinics!inner (
    facility_type,
    bpjs_accepted,
    emergency_available,
    operating_hours,
    clinic_service_offerings (
      price_min,
      price_max,
      is_active,
      service_catalog (
        id,
        code,
        name,
        description
      )
    )
  )
`;

export async function getActiveClinics() {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('locations')
    .select(CLINIC_SELECT_QUERY)
    .eq('location_type', 'clinic')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) throw error;
  return data;
}

export async function getClinicById(id: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('locations')
    .select(CLINIC_SELECT_QUERY)
    .eq('id', id)
    .eq('location_type', 'clinic')
    .single();

  if (error) throw error;
  return data;
}

export interface ServiceCatalogItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export async function getServiceCatalog(): Promise<ServiceCatalogItem[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('service_catalog')
    .select('id, code, name, description')
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as ServiceCatalogItem[];
}