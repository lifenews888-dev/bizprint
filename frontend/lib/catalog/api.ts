'use client'
import { apiFetch } from '@/lib/api'
import type { CatalogData, CatalogInquiry, CatalogRecord } from './types'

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
  public: (slug: string) => apiFetch<CatalogData & { slug: string; updated_at?: string }>(`/catalogs/public/${encodeURIComponent(slug)}`, { auth: false }),
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bizprint.mn').replace(/\/$/, '')
export const publicUrl = (slug: string) => `${SITE_URL}/c/${slug}`
