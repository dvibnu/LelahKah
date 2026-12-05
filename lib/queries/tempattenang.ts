import { createClient } from '@/lib/supabase/client';

export async function getActiveQuietPlaces(city?: string) {
  const supabase = createClient();

  let query = supabase
    .from('locations')
    .select(`
      id,
      name,
      city,
      district,
      address,
      lat,
      lng,
      phone,
      website_url,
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
    `)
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