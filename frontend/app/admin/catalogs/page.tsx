'use client'
/** Үйлчлүүлэгчдийн бүтээсэн каталогууд — хэн, хэдэн бүтээгдэхүүнтэй, нийтэлсэн эсэх, үзэлт */
import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { AdminDataTable, type Column } from '@/components/admin/AdminDataTable'
import { Badge } from '@/components/ui/badge'
import { publicUrl } from '@/lib/catalog/api'

type Row = {
  id: string; slug: string; title: string; status: 'draft' | 'published'; views: number; products_count: number
  updated_at: string; brand_name?: string; primary_color?: string; user_id: string
  user_name?: string; user_email?: string; user_phone?: string
}

export default function AdminCatalogs() {
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  useEffect(() => {
    apiFetch<Row[]>('/catalogs/admin/all').then(setRows).catch((e) => setErr(e.message)).finally(() => setLoading(false))
  }, [])

  const stats = useMemo(() => ({
    total: rows.length,
    published: rows.filter((r) => r.status === 'published').length,
    products: rows.reduce((s, r) => s + Number(r.products_count || 0), 0),
    views: rows.reduce((s, r) => s + Number(r.views || 0), 0),
  }), [rows])

  const columns: Column<Row>[] = [
    { key: 'title', label: 'Каталог', render: (r) => (
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: r.primary_color || '#D9531F' }} />
        <span>
          <span className="block font-medium text-foreground">{r.title}</span>
          <span className="text-xs text-muted-foreground">{r.brand_name}</span>
        </span>
      </span>
    ) },
    { key: 'user_name', label: 'Хэрэглэгч', render: (r) => (
      <span className="text-muted-foreground">
        <span className="block">{r.user_name || r.user_email || r.user_id}</span>
        {r.user_phone && <a href={`tel:${r.user_phone}`} className="text-xs hover:underline">{r.user_phone}</a>}
      </span>
    ) },
    { key: 'products_count', label: 'Бараа', className: 'text-right', render: (r) => <span>{r.products_count}</span> },
    { key: 'status', label: 'Төлөв', className: 'text-center', render: (r) => (
      <Badge variant={r.status === 'published' ? 'default' : 'secondary'} className="text-[10px]">{r.status === 'published' ? 'Нийтэлсэн' : 'Ноорог'}</Badge>
    ) },
    { key: 'views', label: 'Үзэлт', className: 'text-right', render: (r) => <span className="text-muted-foreground">{r.views}</span> },
    { key: 'updated_at', label: 'Шинэчилсэн', render: (r) => <span className="text-muted-foreground text-xs">{r.updated_at ? new Date(r.updated_at).toLocaleDateString('mn-MN') : ''}</span> },
    { key: 'slug', label: '', render: (r) => r.status === 'published'
      ? <a href={publicUrl(r.slug)} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-primary hover:underline">Нээх ↗</a>
      : <span className="text-xs text-muted-foreground">—</span> },
  ]

  return (
    <div className="p-4 md:p-6">
      <AdminPageHeader title="Каталог, ном" description="Үйлчлүүлэгчдийн хэвлэл бүтээгчээр бүтээсэн каталог, номууд — хэвлэлийн боломжит захиалагчид" />
      {err && <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Нийт каталог', value: stats.total, color: '#D9531F' },
          { label: 'Нийтэлсэн', value: stats.published, color: '#10B981' },
          { label: 'Нийт бараа', value: stats.products, color: '#8B5CF6' },
          { label: 'Нийт үзэлт', value: stats.views, color: '#F59E0B' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-border bg-card p-5 text-center">
            <div className="text-2xl font-bold" style={{ color: k.color }}>{k.value}</div>
            <div className="mt-1 text-sm text-muted-foreground">{k.label}</div>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <AdminDataTable data={rows} columns={columns} loading={loading} searchKeys={['title', 'brand_name', 'user_name', 'user_email']} searchPlaceholder="Каталог, брэнд, хэрэглэгч хайх..." emptyIcon="📘" emptyText="Каталог байхгүй" />
      </div>
    </div>
  )
}
