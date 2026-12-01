import type { StyleCard } from './styles'

/* Стилийн жижиг постер (зураггүй, CSS-ээр) */
function Deco({ s }: { s: StyleCard }) {
  const a = s.accent
  switch (s.deco) {
    case 'line':
      return <div className="absolute bottom-[22%] left-[14%] h-px w-[30%]" style={{ background: a }} />
    case 'frame':
      return <div className="absolute inset-[8%] border" style={{ borderColor: a, opacity: 0.7 }} />
    case 'blob':
      return (<>
        <div className="absolute -right-[10%] -top-[12%] h-[55%] w-[55%] rounded-full" style={{ background: a }} />
        <div className="absolute bottom-[8%] left-[8%] h-[18%] w-[18%] rounded-full" style={{ background: '#3DD6D0' }} />
      </>)
    case 'grid':
      return <div className="absolute inset-0 opacity-20" style={{ backgroundImage: `linear-gradient(${a} 1px,transparent 1px),linear-gradient(90deg,${a} 1px,transparent 1px)`, backgroundSize: '18px 18px' }} />
    case 'ornament':
      return (<>
        <div className="absolute inset-x-0 top-0 h-[14%]" style={{ backgroundImage: `repeating-linear-gradient(45deg,${a} 0 6px,transparent 6px 12px),repeating-linear-gradient(-45deg,${a} 0 6px,transparent 6px 12px)`, opacity: 0.85 }} />
        <div className="absolute inset-x-0 bottom-0 h-[14%]" style={{ backgroundImage: `repeating-linear-gradient(45deg,${a} 0 6px,transparent 6px 12px),repeating-linear-gradient(-45deg,${a} 0 6px,transparent 6px 12px)`, opacity: 0.85 }} />
      </>)
    case 'stripes':
      return <div className="absolute inset-x-0 bottom-0 h-[26%]" style={{ backgroundImage: `repeating-linear-gradient(0deg,${s.fg} 0 5px,${s.bg} 5px 10px,${a} 10px 15px,${s.bg} 15px 20px)` }} />
    case 'leaf':
      return <div className="absolute -bottom-[10%] -right-[6%] h-[55%] w-[40%] rotate-[30deg] rounded-[0_100%_0_100%]" style={{ background: a, opacity: 0.6 }} />
    case 'glow':
      return <div className="absolute left-1/2 top-1/2 h-[70%] w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" style={{ background: a, opacity: 0.25 }} />
    default:
      return null
  }
}

export function StylePoster({ s }: { s: StyleCard }) {
  return (
    <div className="relative aspect-[4/5] w-full overflow-hidden" style={{ background: s.bg, color: s.fg, fontFamily: s.font }}>
      <Deco s={s} />
      <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
        <div className="text-[20px] leading-tight sm:text-[22px]" style={{ fontWeight: s.weight, letterSpacing: s.tracking }}>{s.headline}</div>
        <div className="mt-2 text-[10px] opacity-80" style={{ letterSpacing: '0.08em', color: s.id === 'tech' ? s.accent : undefined }}>{s.sub}</div>
      </div>
    </div>
  )
}

