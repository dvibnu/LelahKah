/**
 * Rate limiter in-memory sederhana untuk route handler.
 * Cukup untuk mencegah penyalahgunaan ringan pada satu instance.
 * Untuk produksi multi-instance, ganti dengan penyimpanan bersama (Redis/Upstash).
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  limit = 30,
  windowMs = 60_000,
): boolean {
  const now = Date.now();

  // Bersihkan entri kedaluwarsa sesekali agar map tidak tumbuh tanpa batas.
  if (buckets.size > 1_000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (bucket.count >= limit) return false;

  bucket.count += 1;
  return true;
}
