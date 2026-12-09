'use client'
/**
 * NFC пайз, NFC карт руу холбоос (эсвэл контакт) бичих — Web NFC (Android-ийн Chrome).
 * iPhone, компьютерийн хөтөч Web NFC дэмждэггүй тул тэнд товч гарахгүй, тайлбар харуулна.
 */
import { useEffect, useState } from 'react'
import { Nfc } from 'lucide-react'

export const nfcSupported = () => typeof window !== 'undefined' && 'NDEFReader' in window

/** Холбоос бол URL бичлэг, vCard бол text/vcard бичлэг */
export async function writeNfc(payload: string) {
  const Reader = (window as unknown as { NDEFReader: new () => { write: (m: unknown, o?: unknown) => Promise<void> } }).NDEFReader
  const record = /^https?:\/\//i.test(payload)
    ? { recordType: 'url', data: payload }
    : { recordType: 'mime', mediaType: 'text/vcard', data: new TextEncoder().encode(payload) }
  await new Reader().write({ records: [record] }, { overwrite: true })
}

export default function NfcWrite({ payload, className = '' }: { payload: string; className?: string }) {
  const [ok, setOk] = useState<boolean | null>(null)
  const [state, setState] = useState<'idle' | 'wait' | 'done' | 'error'>('idle')
  const [msg, setMsg] = useState('')
  useEffect(() => setOk(nfcSupported()), [])
  if (ok === null || !payload) return null
  if (!ok) {
    return <p className={`text-[11.5px] leading-5 text-gray-500 ${className}`}>Өөрийн NFC пайз, картанд бичихдээ энэ хуудсыг Android утасны Chrome-оор нээнэ үү (iPhone дэмжихгүй).</p>
  }
  const go = async () => {
    setState('wait'); setMsg('')
    try {
      await writeNfc(payload)
      setState('done'); setMsg('Бичигдлээ. Утсаа NFC-д ойртуулахад нээгдэнэ.')
    } catch (e) {
      setState('error'); setMsg(e instanceof Error && e.name === 'NotAllowedError' ? 'NFC-ийн зөвшөөрөл өгөөгүй байна.' : 'Бичиж чадсангүй — NFC пайзыг утасны арын хэсэгт ойртуулаад дахин оролдоно уу.')
    }
  }
  return (
    <div className={className}>
      <button type="button" onClick={go} disabled={state === 'wait'}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-blue-600 py-2 text-[13px] font-medium text-blue-700 disabled:opacity-60">
        <Nfc className="h-4 w-4" /> {state === 'wait' ? 'NFC пайзаа утсанд ойртуулна уу…' : 'Өөрийн NFC пайз, картанд бичих'}
      </button>
      {msg && <p className={`mt-1 text-[11.5px] ${state === 'done' ? 'text-green-700' : 'text-red-600'}`}>{msg}</p>}
    </div>
  )
}
