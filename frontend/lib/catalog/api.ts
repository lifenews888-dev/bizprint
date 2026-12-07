'use client'
import { apiFetch } from '@/lib/api'
import type { CatalogContributor, CatalogData, CatalogInquiry, CatalogProduct, CatalogRecord, ContributorProfile } from './types'

export const catalogsApi = {
  mine: () => apiFetch<CatalogRecord[]>('/catalogs'),
  get: (id: string) => apiFetch<CatalogRecord>(`/catalogs/${id}`),
  create: (d: Partial<CatalogData>) => apiFetch<CatalogRecord>('/catalogs', { method: 'POST', body: d as Record<string, unknown> }),
  update: (id: string, d: Partial<CatalogData> & { slug?: string }) => apiFetch<CatalogRecord>(`/catalogs/${id}`, { method: 'PUT', body: d as Record<string, unknown> }),
  setPublished: (id: string, published: boolean) => apiFetch<CatalogRecord>(`/catalogs/${id}/status`, { method: 'PATCH', body: { published } }),
  remove: (id: string) => apiFetch<{ success: boolean }>(`/catalogs/${id}`, { method: 'DELETE' }),
  inquire: (slug: string, d: { kind: 'order' | 'quote'; name: string; phone: string; email?: string; note?: string; items: { id: string; qty: number }[] }) =>
    apiFetch<{ id: string; total: number | null }>(`/catalogs/public/${encodeURIComponent(slug)}/inquiries`, { method: 'POST', auth: false, body: d }),
  inquiries: (catalogId?: string) => apiFetch<CatalogInquiry[]>(`/catalogs/inquiries${catalogId ? `?catalog=${catalogId}` : ''}`),
  setInquiryStatus: (id: string, status: CatalogInquiry['status']) => apiFetch(`/catalogs/inquiries/${id}`, { method: 'PATCH', body: { status } }),
  sheet: (id: string, url: string) => apiFetch<{ csv: string }>(`/catalogs/${id}/sheet`, { method: 'POST', body: { url } }),
  contributors: (id: string) => apiFetch<CatalogContributor[]>(`/catalogs/${id}/contributors`),
  addContributors: (id: string, items: { name: string; contact?: string }[]) => apiFetch<CatalogContributor[]>(`/catalogs/${id}/contributors`, { method: 'POST', body: { items } }),
  review: (id: string, cid: string, action: 'approve' | 'return' | 'remove' | 'rename' | 'pick', extra: { note?: string; name?: string; contact?: string; ids?: string[] } = {}) =>
    apiFetch<CatalogRecord>(`/catalogs/${id}/contributors/${cid}`, { method: 'PATCH', body: { action, ...extra } }),
  stats: (id: string, days = 30) => apiFetch<CatalogStats>(`/catalogs/${id}/stats?days=${days}`),
  contribGet: (token: string) => apiFetch<ContribView>(`/catalogs/contrib/${encodeURIComponent(token)}`, { auth: false }),
  contribSave: (token: string, d: ContribData, submit = false) =>
    apiFetch<ContribView>(`/catalogs/contrib/${encodeURIComponent(token)}${submit ? '/submit' : ''}`, { method: submit ? 'POST' : 'PUT', auth: false, body: d as unknown as Record<string, unknown> }),
  public: (slug: string) => apiFetch<CatalogData & { slug: string; updated_at?: string }>(`/catalogs/public/${encodeURIComponent(slug)}`, { auth: false }),
}

export type CatalogStats = {
  days: number
  totals: { views: number; visitors: number; products: number; adds: number; shares: number; pdfs: number; calls: number }
  inquiries: { n: number; sum: number; orders: number; quotes: number }
  daily: { day: string; views: number; products: number; adds: number }[]
  top: { id: string; name: string; image: string; price: number | null; opens: number; adds: number }[]
  all_time_views: number
}

export type ContribData = { profile: ContributorProfile; products: CatalogProduct[] }
export type ContribView = {
  catalog: Pick<CatalogData, 'title' | 'brand' | 'settings'>
  contributor: { name: string; status: CatalogContributor['status']; review_note: string; submitted_at: string | null; data: ContribData }
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bizprint.mn').replace(/\/$/, '')
export const publicUrl = (slug: string) => `${SITE_URL}/c/${slug}`
export const contribUrl = (token: string) => `${SITE_URL}/catalog-submit/${token}`
