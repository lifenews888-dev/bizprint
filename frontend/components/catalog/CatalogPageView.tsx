'use client'
/** Каталогийн нэг хуудсыг SVG-ээр зурна (мм нэгж). PDF-тэй яг ижил дүрсүүд — lib/catalog/layout.ts */
import { memo, useId } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ASCENT, PT, type CatalogPage } from '@/lib/catalog/layout'
import { CATALOG_FONT, familyOf } from '@/lib/catalog/fonts'

function CatalogPageViewInner({ page, w, h, className, style, onProduct }: { page: CatalogPage; w: number; h: number; className?: string; style?: React.CSSProperties; onProduct?: (id: string) => void }) {
  const uid = useId().replace(/:/g, '')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} style={{ display: 'block', background: '#fff', ...style }} fontFamily={`${CATALOG_FONT}, 'Montserrat', sans-serif`} role="img" aria-label={page.title}>
      <defs>
        <clipPath id={`${uid}-page`}><rect x={0} y={0} width={w} height={h} /></clipPath>
      </defs>
      <g clipPath={`url(#${uid}-page)`}>
        {page.els.map((e, i) => {
          switch (e.t) {
            case 'rect':
              return <rect key={i} x={e.x} y={e.y} width={e.w} height={e.h} rx={e.r || 0} fill={e.fill} fillOpacity={e.opacity ?? 1} stroke={e.stroke} strokeWidth={e.stroke ? e.sw || 0.25 : 0} shapeRendering={e.opacity != null && e.opacity < 1 && !e.r ? 'crispEdges' : undefined} />
            case 'circle':
              return <circle key={i} cx={e.cx} cy={e.cy} r={e.r} fill={e.fill} fillOpacity={e.opacity ?? 1} />
            case 'line':
              return <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={e.color} strokeWidth={e.w} strokeDasharray={e.dash ? '0.6 0.9' : undefined} />
            case 'image': {
              const id = `${uid}-c${i}`
              return (
                <g key={i}>
                  {e.r ? <clipPath id={id}><rect x={e.x} y={e.y} width={e.w} height={e.h} rx={e.r} /></clipPath> : null}
                  {e.bg ? <rect x={e.x} y={e.y} width={e.w} height={e.h} rx={e.r || 0} fill={e.bg} /> : null}
                  <image href={e.src} x={e.x} y={e.y} width={e.w} height={e.h} preserveAspectRatio={e.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'} clipPath={e.r ? `url(#${id})` : undefined} />
                </g>
              )
            }
            case 'text': {
              const fs = e.size * PT
              const ax = e.align === 'center' ? e.x + e.w / 2 : e.align === 'right' ? e.x + e.w : e.x
              const anchor = e.align === 'center' ? 'middle' : e.align === 'right' ? 'end' : 'start'
              return (
                <text key={i} fontSize={fs} fontWeight={e.bold ? 700 : 400} fill={e.color} textAnchor={anchor} fontFamily={e.font ? `${familyOf(e.font)}, ${CATALOG_FONT}, sans-serif` : undefined} transform={e.rot ? `rotate(-90 ${e.rot.cx} ${e.rot.cy})` : undefined}>
                  {e.lines.map((l, j) => <tspan key={j} x={ax} y={e.y + fs * ASCENT + j * e.lh}>{l}</tspan>)}
                </text>
              )
            }
            case 'hot':
              return onProduct ? (
                <rect key={i} x={e.x} y={e.y} width={e.w} height={e.h} fill="transparent" style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label="Бүтээгдэхүүн дэлгэрэнгүй"
                  onClick={(ev) => { ev.stopPropagation(); onProduct(e.id) }} onKeyDown={(ev) => { if (ev.key === 'Enter') onProduct(e.id) }} />
              ) : null
            case 'qr':
              return <QRCodeSVG key={i} value={e.value} x={e.x} y={e.y} width={e.size} height={e.size} size={e.size} fgColor={e.color} bgColor={e.bg} level="M" marginSize={0} />
          }
        })}
      </g>
    </svg>
  )
}

export const CatalogPageView = memo(CatalogPageViewInner)
export default CatalogPageView
