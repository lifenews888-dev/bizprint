'use client'
import { useState } from 'react'
import { apiFetch } from '@/lib/api'

/** И-баримт: хувь хүн эсвэл байгууллага (7 оронтой регистр). Төлбөр ормогц баримт гарна. */
export type EbarimtValue = { type: 'person' | 'company'; reg_no: string; name: string }

export default function EbarimtChoice({ value, onChange }: { value: EbarimtValue; onChange: (v: EbarimtValue) => void }) {
  const [checking, setChecking] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const check = async (reg: string) => {
    if (!/^\d{7}$/.test(reg)) { setNote(null); return }
    setChecking(true)
    try {
      const r = await apiFetch<{ name: string | null }>(`/ebarimt/company/${reg}`)
      onChange({ type: 'company', reg_no: reg, name: r?.name || '' })
      setNote({ ok: true, text: r?.name || 'Регистр баталгаажлаа' })
    } catch {
      setNote({ ok: false, text: 'Регистр шалгаж чадсангүй — зөв эсэхийг нягтална уу (баримт гарахад дахин шалгана)' })
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="col-span-full">
      <div className="mb-1.5 text-sm font-medium text-[#374151]">И-баримт</div>
      <div className="inline-flex gap-1 rounded-full bg-[#F1F5F9] p-1">
        {([['person', 'Хувь хүн'], ['company', 'Байгууллага']] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => { onChange({ ...value, type: k }); setNote(null) }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${value.type === k ? 'bg-white text-[#0B57D0] shadow-sm' : 'text-[#64748B]'}`}>
            {label}
          </button>
        ))}
      </div>
      {value.type === 'company' && (
        <div className="mt-3">
          <input inputMode="numeric" maxLength={7} placeholder="Байгууллагын регистр (7 орон)" value={value.reg_no}
            onChange={(e) => { const reg = e.target.value.replace(/\D/g, '').slice(0, 7); onChange({ ...value, reg_no: reg, name: '' }); void check(reg) }}
            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-base outline-none focus:border-[#0B57D0]" />
          <div className={`mt-1.5 text-xs ${note ? (note.ok ? 'text-emerald-700' : 'text-amber-700') : 'text-[#64748B]'}`}>
            {checking ? 'Шалгаж байна…' : note ? note.text : 'Баримт байгууллагын нэр дээр гарна.'}
          </div>
        </div>
      )}
    </div>
  )
}
