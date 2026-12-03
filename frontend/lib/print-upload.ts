'use client'
import { API_URL, getToken } from '@/lib/api'

/** Хэвлэлийн эх файл: PDF, AI, EPS, CDR, PSD, TIFF, PNG, JPG, ZIP — 500MB хүртэл (backend /print-network/files) */
export const PRINT_ACCEPT = '.pdf,.ai,.eps,.cdr,.psd,.tif,.tiff,.png,.jpg,.jpeg,.zip'
export const PRINT_MAX = 500 * 1024 * 1024
export type PrintFile = { url: string; name: string; size: number }

export function checkPrintFile(f: File): string | null {
  const ext = '.' + (f.name.split('.').pop() || '').toLowerCase()
  if (!PRINT_ACCEPT.split(',').includes(ext)) return `«${f.name}» — энэ төрлийн файл хүлээн авахгүй (${PRINT_ACCEPT.replace(/\./g, '').toUpperCase().replace(/,/g, ', ')}).`
  if (f.size > PRINT_MAX) return `«${f.name}» 500MB-аас их байна. WeTransfer, Google Drive холбоосыг тэмдэглэлд бичээрэй.`
  return null
}

export function uploadPrintFile(file: File, onProgress?: (pct: number) => void): Promise<PrintFile> {
  return new Promise((resolve, reject) => {
    const fd = new FormData()
    fd.append('file', file, file.name)
    const x = new XMLHttpRequest()
    x.open('POST', `${API_URL}/api/print-network/files`)
    const tok = getToken()
    if (tok) x.setRequestHeader('Authorization', `Bearer ${tok}`)
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    x.onload = () => {
      let j: { file_url?: string; original_name?: string; size_bytes?: number; message?: string; data?: { file_url?: string; original_name?: string; size_bytes?: number } } = {}
      try { j = JSON.parse(x.responseText) } catch { /* */ }
      const d = j.data && j.data.file_url ? j.data : j
      if (x.status >= 200 && x.status < 300 && d.file_url) {
        resolve({ url: d.file_url.startsWith('http') ? d.file_url : `${API_URL}${d.file_url}`, name: d.original_name || file.name, size: d.size_bytes || file.size })
      } else reject(new Error(x.status === 401 ? 'Файл оруулахын тулд нэвтэрнэ үү.' : x.status === 429 ? 'Хэт олон файл илгээлээ, түр хүлээгээд дахин оролдоно уу.' : j.message || 'Файл хуулахад алдаа гарлаа.'))
    }
    x.onerror = () => reject(new Error('Сүлжээний алдаа. Дахин оролдоно уу.'))
    x.send(fd)
  })
}
