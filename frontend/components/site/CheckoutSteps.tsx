import { ChevronRight } from 'lucide-react'

/** Захиалгын алхам: Захиалга › Хаяг › Төлбөр (umbverto-bizprint.odoo.com загвар) */
export default function CheckoutSteps({ current }: { current: 0 | 1 | 2 }) {
  const steps = ['Захиалга', 'Хаяг', 'Төлбөр']
  return (
    <ol className="flex items-center gap-3 text-[13px]">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-3">
          <span className={i === current ? 'font-semibold text-gray-900' : 'text-gray-400'}>{s}</span>
          {i < steps.length - 1 && <ChevronRight size={14} className="text-gray-400" />}
        </li>
      ))}
    </ol>
  )
}

