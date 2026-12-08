'use client'
/** Загварчлагч нь хөтчийн localStorage (брэнд, ноорог), canvas-д тулгуурладаг тул зөвхөн хөтөч дээр зурна */
import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const Wait = () => <main className="flex min-h-[60vh] items-center justify-center gap-2 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Ачаалж байна…</main>

export const TplGalleryClient = dynamic(() => import('./TplGallery'), { ssr: false, loading: Wait })
export const TplEditorClient = dynamic(() => import('./[cat]/[code]/TplEditor'), { ssr: false, loading: Wait })
