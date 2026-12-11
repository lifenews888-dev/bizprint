'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import CatalogViewer from '@/components/catalog/CatalogViewer'
import { sampleCatalog } from '@/lib/catalog/sample'
import PresetGallery from '@/components/catalog/PresetGallery'
import { applyPreset, CATALOG_PRESETS, type CatalogPreset } from '@/lib/catalog/presets'

const ORANGE = '#D9531F'
const START = '/dashboard/customer/catalogs'

const STEPS = [
  ['Брэндээ оруул', 'Нэр, лого, өнгө, танилцуулга, холбоо барих мэдээлэл.'],
  ['Бүтээгдэхүүнээ нэм', 'Excel жагсаалтаа оруулаад, зургуудаа код (SKU)-оор нь нэг дор хуулна.'],
  ['Загвараа сонго', '30 бэлэн загвараас — каталог, үнийн жагсаалт, сэтгүүл, брошур, түүхэн ном. Хуудаслалтыг систем хийнэ.'],
  ['Хуваалц, хэвлүүл', 'Вэб холбоос, QR код, PDF — эсвэл нэг товчоор BizPrint-ээр хэвлүүлнэ.'],
]
const FEATURES = [
  ['Автомат хуудаслалт', 'Ангилал бүрээр бүлэглэж, агуулгын хуудас, хуудасны дугаар, нүүр, ар нүүрийг өөрөө бүтээнэ.'],
  ['Вэб каталог + QR', 'bizprint.mn/c/таны-нэр холбоосоор утсан дээр ном шиг эргүүлж үзнэ, бүтээгдэхүүн хайна.'],
  ['Хэвлэлд бэлэн PDF', '3 мм bleed, суулгасан фонт, хуудас 4-ийн үржвэр — хэвлэх үйлдвэрт шууд өгөхөд бэлэн.'],
  ['1000 хүртэл бүтээгдэхүүн', 'Үнийн жагсаалт, бөөний каталог, ресторан, барилгын материал — ямар ч салбарт.'],
  ['Каталогоос шууд захиалга', 'Худалдан авагч бараа дээр дарж жагсаалтдаа нэмээд захиалга эсвэл үнийн санал илгээнэ — танд мэдэгдэл очно.'],
  ['Google Sheet-тэй холбоно', 'Үнэ, нэр төрлөө Sheet дээрээ засаад нэг товч дарахад вэб каталог шинэчлэгдэнэ — дахин хэвлэх шаардлагагүй.'],
  ['Монгол хэлэнд зориулсан', 'Ү, Ө, ₮ бүгд зөв гарна. Кирилл нэрээс холбоос автоматаар үүснэ.'],
]

export default function CatalogMakerLanding() {
  const [preset, setPreset] = useState<CatalogPreset>(CATALOG_PRESETS[0])
  const base = useMemo(() => sampleCatalog(), [])
  const data = useMemo(() => applyPreset(base, preset), [base, preset])
  const pick = (p: CatalogPreset) => { setPreset(p); document.getElementById('demo-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  return (
    <div style={{ fontFamily: "'DM Sans','Segoe UI',system-ui,sans-serif", color: '#111827' }}>
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 20px 24px', display: 'grid', gap: 28 }}>
        <div style={{ maxWidth: 760 }}>
          <span style={{ display: 'inline-block', background: '#FFF7ED', color: ORANGE, fontWeight: 700, fontSize: 13, padding: '4px 10px', borderRadius: 999 }}>Шинэ · Үнэгүй</span>
          <h1 style={{ fontSize: 'clamp(2rem,4.6vw,3.2rem)', lineHeight: 1.1, letterSpacing: '-0.02em', margin: '12px 0 12px', fontWeight: 800 }}>
            Каталог, ном, сэтгүүлээ <span style={{ color: ORANGE }}>өөрөө</span> бүтээ
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.6, color: '#4B5563', margin: 0 }}>
            Бүтээгдэхүүний каталог 5 минутад бүтнэ. Ойн ном, ураг удмын ном, сэтгүүлд оролцогч бүрт холбоос өгч бичвэр, зургийг цуглуулна — систем хуудаслаж, вэб хувилбар, хэвлэлд бэлэн PDF гаргана. BizPrint-ээр хэвлүүлээрэй.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
            <Link href={START} style={{ background: ORANGE, color: '#fff', padding: '14px 22px', borderRadius: 999, fontWeight: 700, textDecoration: 'none', fontSize: 16 }}>Эхлэх →</Link>
            <a href="#demo" style={{ border: '1px solid #D1D5DB', color: '#111827', padding: '14px 22px', borderRadius: 999, fontWeight: 600, textDecoration: 'none', fontSize: 16 }}>Жишээ үзэх</a>
          </div>
        </div>
      </section>

      <section id="demo" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 20px 40px' }}>
        <h2 style={{ fontSize: 'clamp(1.4rem,2.6vw,1.9rem)', margin: '0 0 6px', fontWeight: 800 }}>30 бэлэн загвар</h2>
        <p style={{ margin: '0 0 14px', color: '#4B5563', fontSize: 15 }}>Хэвлэлийн газрын бодит каталог, сэтгүүл, номын эх бэлтгэлээс санаа авсан. Загвар дээр дарж жишээг доор үзээд, өөрийн бараа, лого, өнгөөр эхлүүлээрэй.</p>
        <PresetGallery data={base} value={preset.id} onPick={pick} />
        <div id="demo-view" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', margin: '22px 0 10px', scrollMarginTop: 80 }}>
          <span style={{ fontSize: 15 }}><b>{preset.name}</b> <span style={{ color: '#6B7280' }}>— {preset.hint}</span></span>
          <Link href={`${START}?preset=${preset.id}`} style={{ marginLeft: 'auto', background: ORANGE, color: '#fff', padding: '10px 18px', borderRadius: 999, fontWeight: 700, textDecoration: 'none', fontSize: 15 }}>Энэ загвараар эхлэх →</Link>
        </div>
        <CatalogViewer data={data} url="https://bizprint.mn/catalog-maker" allowDownload={false} height="min(78vh, 760px)" />
      </section>

      <section style={{ background: '#F6F7F9', padding: '48px 20px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <h2 style={{ fontSize: 'clamp(1.5rem,3vw,2.1rem)', margin: '0 0 24px', fontWeight: 800 }}>4 алхам</h2>
          <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}>
            {STEPS.map(([h, d], i) => (
              <li key={h} style={{ background: '#fff', borderRadius: 18, padding: 20 }}>
                <span style={{ display: 'inline-grid', placeItems: 'center', width: 36, height: 36, borderRadius: 999, background: '#111827', color: '#fff', fontWeight: 700 }}>{i + 1}</span>
                <h3 style={{ margin: '12px 0 6px', fontSize: 17 }}>{h}</h3>
                <p style={{ margin: 0, color: '#4B5563', fontSize: 15, lineHeight: 1.55 }}>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '48px 20px' }}>
        <h2 style={{ fontSize: 'clamp(1.5rem,3vw,2.1rem)', margin: '0 0 24px', fontWeight: 800 }}>Яагаад BizPrint каталог үүсгэгч вэ?</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
          {FEATURES.map(([h, d]) => (
            <div key={h} style={{ borderTop: `3px solid ${ORANGE}`, paddingTop: 12 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>{h}</h3>
              <p style={{ margin: 0, color: '#4B5563', fontSize: 15, lineHeight: 1.55 }}>{d}</p>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 36, background: '#111827', color: '#fff', borderRadius: 24, padding: '28px 24px', display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <h3 style={{ margin: 0, fontSize: 22 }}>Хэвлэмэл каталог хэрэгтэй юу?</h3>
            <p style={{ margin: '6px 0 0', color: 'rgba(255,255,255,.75)', fontSize: 15 }}>Бүрэн өнгөт, A4/A5, скоб эсвэл цавуун хавтаслалт. Хэвлэлийн PDF автоматаар захиалгад хавсарна.</p>
          </div>
          <Link href={START} style={{ background: ORANGE, color: '#fff', padding: '13px 20px', borderRadius: 999, fontWeight: 700, textDecoration: 'none' }}>Эхлэх</Link>
        </div>
      </section>
    </div>
  )
}
