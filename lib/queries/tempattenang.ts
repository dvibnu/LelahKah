import { createClient } from '@/lib/supabase/client';

const QUIET_PLACE_SELECT_QUERY = `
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
  quiet_places!inner (
    place_category,
    noise_level,
    entry_fee_type,
    ambiance,
    accessibility_notes,
    quiet_place_reviews (
      calm_rating,
      crowd_level,
      moderation_status
    )
  )
`;

export async function getActiveQuietPlaces(city?: string) {
  const supabase = createClient();

  let query = supabase
    .from('locations')
    .select(QUIET_PLACE_SELECT_QUERY)
    .eq('location_type', 'quiet_place')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (city) {
    query = query.eq('city', city);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getQuietPlaceById(id: string) {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('locations')
    .select(QUIET_PLACE_SELECT_QUERY)
    .eq('id', id)
    .eq('location_type', 'quiet_place')
    .single();

  if (error) throw error;
  return data;
}