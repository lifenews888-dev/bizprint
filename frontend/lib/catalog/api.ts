'use client'
import { apiFetch } from '@/lib/api'
import type { CatalogData, CatalogRecord } from './types'

export const catalogsApi = {
  mine: () => apiFetch<CatalogRecord[]>('/catalogs'),
  get: (id: string) => apiFetch<CatalogRecord>(`/catalogs/${id}`),
  create: (d: Partial<CatalogData>) => apiFetch<CatalogRecord>('/catalogs', { method: 'POST', body: d as Record<string, unknown> }),
  update: (id: string, d: Partial<CatalogData> & { slug?: string }) => apiFetch<CatalogRecord>(`/catalogs/${id}`, { method: 'PUT', body: d as Record<string, unknown> }),
  setPublished: (id: string, published: boolean) => apiFetch<CatalogRecord>(`/catalogs/${id}/status`, { method: 'PATCH', body: { published } }),
  remove: (id: string) => apiFetch<{ success: boolean }>(`/catalogs/${id}`, { method: 'DELETE' }),
  public: (slug: string) => apiFetch<CatalogData & { slug: string; updated_at?: string }>(`/catalogs/public/${encodeURIComponent(slug)}`, { auth: false }),
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://bizprint.mn').replace(/\/$/, '')
export const publicUrl = (slug: string) => `${SITE_URL}/c/${slug}`
