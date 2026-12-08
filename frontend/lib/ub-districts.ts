/** Улаанбаатарын дүүргүүд — backend/src/common/ub-districts.ts-тэй ижил (захиалгыг ойр үйлдвэрт оноох) */
export const UB_DISTRICTS = [
  { code: 'БЗД', name: 'Баянзүрх' },
  { code: 'БГД', name: 'Баянгол' },
  { code: 'СБД', name: 'Сүхбаатар' },
  { code: 'ЧД', name: 'Чингэлтэй' },
  { code: 'ХУД', name: 'Хан-Уул' },
  { code: 'СХД', name: 'Сонгинохайрхан' },
  { code: 'НД', name: 'Налайх' },
  { code: 'БНД', name: 'Багануур' },
  { code: 'БХД', name: 'Багахангай' },
] as const

/** Хөтчөөс байршил (зөвшөөрвөл). Амжилтгүй бол null */
export function getBrowserLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((res) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return res(null)
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 }),
      () => res(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    )
  })
}
