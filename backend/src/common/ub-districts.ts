/**
 * Улаанбаатарын дүүргүүд (төвийн цэг) — захиалгыг ойр үйлдвэрт оноох, хүргэлтийг оновчлох.
 * frontend/lib/ub-districts.ts-тэй ижил жагсаалт.
 */
export type GeoPoint = { lat: number; lng: number }
export const UB_DISTRICT_LIST: Array<{ code: string; name: string; lat: number; lng: number }> = [
  { code: 'БЗД', name: 'Баянзүрх', lat: 47.9184, lng: 106.9177 },
  { code: 'БГД', name: 'Баянгол', lat: 47.9273, lng: 106.9384 },
  { code: 'СБД', name: 'Сүхбаатар', lat: 47.9065, lng: 106.9021 },
  { code: 'ЧД', name: 'Чингэлтэй', lat: 47.9138, lng: 106.8832 },
  { code: 'ХУД', name: 'Хан-Уул', lat: 47.8953, lng: 106.8917 },
  { code: 'СХД', name: 'Сонгинохайрхан', lat: 47.9057, lng: 106.8325 },
  { code: 'НД', name: 'Налайх', lat: 47.7612, lng: 107.2534 },
  { code: 'БНД', name: 'Багануур', lat: 47.7808, lng: 108.3667 },
  { code: 'БХД', name: 'Багахангай', lat: 47.3330, lng: 107.4800 },
]
export const UB_CENTER: GeoPoint = { lat: 47.9184, lng: 106.9177 }

/** Дүүргийн код эсвэл нэрээс төвийн цэг */
export function districtPoint(v: unknown): GeoPoint | null {
  const s = String(v || '').trim().toLowerCase()
  if (!s) return null
  const d = UB_DISTRICT_LIST.find((x) => x.code.toLowerCase() === s || s.startsWith(x.name.toLowerCase()) || s.includes(x.name.toLowerCase()))
  return d ? { lat: d.lat, lng: d.lng } : null
}

export function validPoint(lat: unknown, lng: unknown): GeoPoint | null {
  const a = Number(lat), b = Number(lng)
  if (lat == null || lng == null || lat === '' || lng === '' || !Number.isFinite(a) || !Number.isFinite(b)) return null
  // Монголын хүрээнд
  if (a < 41 || a > 52.5 || b < 87 || b > 120) return null
  return { lat: a, lng: b }
}

export function distanceKm(p1: GeoPoint, p2: GeoPoint): number {
  const R = 6371, r = (d: number) => (d * Math.PI) / 180
  const dLat = r(p2.lat - p1.lat), dLng = r(p2.lng - p1.lng)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(r(p1.lat)) * Math.cos(r(p2.lat)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
