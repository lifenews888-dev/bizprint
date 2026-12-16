'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { API_URL } from '@/lib/api'
import { fbPixel } from '@/components/FacebookPixel'
import { useStore } from '@/lib/store'

function CheckoutPayContent() {
  const params = useSearchParams()
  const router = useRouter()
  const { clearCart } = useStore()
  const orderId = params.get('orderId') || params.get('order') || ''
  const amount = parseInt(params.get('amount') || '0')
  const description = decodeURIComponent(params.get('desc') || 'BizPrint захиалга')

  const [loading, setLoading] = useState(false)
  const [invoice, setInvoice] = useState<{ invoiceId: string; followUpLink: string } | null>(null)
  const [error, setError] = useState('')
  const [paid, setPaid] = useState(false)
  const [checking, setChecking] = useState(false)

  const createInvoice = async () => {
    if (!orderId || !amount) { setError('Захиалгын мэдээлэл дутуу байна'); return }
    setLoading(true); setError('')
    try {
      const res = await fetch(`${API_URL}/api/payment/bonum/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, amount, description }),
      })
      const data = await res.json()
      if (data.paid) { setPaid(true); clearCart() }
      else if (data.error) setError(data.error)
      else {
        setInvoice(data)
        fbPixel.initiateCheckout({ value: amount, productName: description })
      }
    } catch { setError('Сервертэй холбогдож чадсангүй') }
    finally { setLoading(false) }
  }

  const checkPayment = async () => {
    if (!invoice?.invoiceId) return
    setChecking(true)
    try {
      // Bonum-аас шууд асууна (webhook хоцорсон/ирээгүй үед ч баталгаажна)
      const res = await fetch(`${API_URL}/api/payment/bonum/reconcile/${invoice.invoiceId}`, { method: 'POST' })
      const data = await res.json()
      if (data.paid) {
        setPaid(true)
        fbPixel.purchase({ orderId, value: amount, productName: description })
      } else {
        alert('Төлбөр бүртгэгдсэнгүй. QPay эсвэл банкны апп-аар төлсөн эсэхийг шалгана уу.')
      }
    } catch { alert('Шалгахад алдаа гарлаа') }
    finally { setChecking(false) }
  }

  useEffect(() => { if (orderId && amount > 0) createInvoice() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Төлбөр webhook-оор баталгаажихыг 5 сек тутамд автоматаар шалгана (15 мин хүртэл).
  useEffect(() => {
    if (!invoice?.invoiceId || paid) return
    let n = 0
    const t = setInterval(async () => {
      n += 1
      if (n > 180) { clearInterval(t); return }
      try {
        // 30 сек тутамд Bonum-аас шууд асууна, бусад үед манай өгөгдлийн сангаас (webhook)
        const res = n % 6 === 0
          ? await fetch(`${API_URL}/api/payment/bonum/reconcile/${invoice.invoiceId}`, { method: 'POST' })
          : await fetch(`${API_URL}/api/payment/bonum/status/${invoice.invoiceId}`)
        const data = await res.json()
        if (data?.paid) {
          clearInterval(t)
          setPaid(true)
          clearCart()
          fbPixel.purchase({ orderId, value: amount, productName: description })
        } else if (data?.status === 'expired' || data?.status === 'failed') {
          // Нэхэмжлэхийн хугацаа дууссан / цуцлагдсан — шинэ нэхэмжлэх үүсгэх боломж өгнө.
          clearInterval(t)
          setInvoice(null)
          setError(data.status === 'expired'
            ? 'Нэхэмжлэхийн хугацаа (1 цаг) дууссан. «Дахин оролдох» дарж шинэ нэхэмжлэх үүсгэнэ үү.'
            : 'Төлбөр амжилтгүй боллоо. «Дахин оролдох» дарж дахин төлнө үү.')
        }
      } catch {}
    }, 5000)
    return () => clearInterval(t)
  }, [invoice?.invoiceId, paid]) // eslint-disable-line react-hooks/exhaustive-deps

  if (paid) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ textAlign: 'center', maxWidth: 360 }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', fontSize: 40 }}><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Төлбөр амжилттай!</h1>
        <p style={{ color: 'var(--text3)', fontSize: 14, marginBottom: 24 }}>Захиалга #{orderId.slice(0, 8).toUpperCase()} баталгаажлаа</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button onClick={() => router.push(/багц —|QR дижитал карт/.test(description) ? (/QR дижитал карт/.test(description) ? '/dashboard/customer/digital-card' : '/saas') : '/track?order=' + orderId)}
            style={{ padding: '10px 20px', background: '#D9531F', color: '#fff', border: 'none', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            {/багц —/.test(description) ? 'Багцаа харах' : /QR дижитал карт/.test(description) ? 'Дижитал карт руу' : 'Захиалга хянах'}
          </button>
          <button onClick={() => router.push('/')}
            style={{ padding: '10px 20px', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text2)', borderRadius: 999, fontSize: 13, cursor: 'pointer' }}>
            Нүүр хуудас
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ maxWidth: 420, width: '100%', background: 'var(--surface)', borderRadius: 20, border: '1px solid var(--border)', padding: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', textAlign: 'center', marginBottom: 4 }}>Төлбөр төлөх</h1>
        <p style={{ color: 'var(--text3)', fontSize: 13, textAlign: 'center', marginBottom: 24 }}>{description}</p>

        <div style={{ background: 'rgba(217,83,31,0.06)', border: '1px solid rgba(217,83,31,0.2)', borderRadius: 16, padding: 20, textAlign: 'center', marginBottom: 20 }}>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Нийт дүн</p>
          <p style={{ fontSize: 36, fontWeight: 800, color: '#D9531F' }}>{amount.toLocaleString()}₮</p>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>Захиалга #{orderId.slice(0, 8).toUpperCase()}</p>
        </div>

        {error && (
          <div style={{ padding: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 12, color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>
            {error}
            <button onClick={createInvoice} style={{ display: 'block', margin: '8px auto 0', background: 'none', border: 'none', color: '#EF4444', fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}>Дахин оролдох</button>
          </div>
        )}

        {loading && (
          <div style={{ textAlign: 'center', padding: '32px 0' }}>
            <div style={{ width: 40, height: 40, border: '3px solid var(--border)', borderTopColor: '#D9531F', borderRadius: '50%', margin: '0 auto 12px', animation: 'spin 1s linear infinite' }} />
            <p style={{ color: 'var(--text3)', fontSize: 13 }}>Төлбөрийн холбоос үүсгэж байна...</p>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          </div>
        )}

        {invoice && !loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <a href={invoice.followUpLink}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, width: '100%', padding: '16px 0', background: '#D9531F', color: '#fff', fontWeight: 700, borderRadius: 999, fontSize: 16, textDecoration: 'none' }}>
              Төлбөр төлөх →
            </a>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '8px 0' }}>
              {['QPay', 'Банкны апп', 'Visa', 'Mastercard'].map(m => (
                <span key={m} style={{ fontSize: 11, color: 'var(--text3)', background: 'var(--surface2)', padding: '4px 8px', borderRadius: 6, fontWeight: 500 }}>{m}</span>
              ))}
            </div>

            <button onClick={checkPayment} disabled={checking}
              style={{ width: '100%', padding: '12px 0', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text2)', borderRadius: 999, fontSize: 13, cursor: 'pointer', opacity: checking ? 0.5 : 1 }}>
              {checking ? 'Шалгаж байна...' : '✓ Төлбөр шалгах'}
            </button>

            <p style={{ fontSize: 11, color: 'var(--text3)', textAlign: 'center' }}>
              {params.get('return')
                ? 'Банкнаас баталгаажуулалт ирэхийг хүлээж байна — хэдэн секундэд автоматаар шинэчлэгдэнэ.'
                : 'Төлбөр төлөгдмөгц энэ хуудас автоматаар шинэчлэгдэнэ. Нэхэмжлэх 1 цаг хүчинтэй.'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function CheckoutPayPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: '#D9531F', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>}>
      <CheckoutPayContent />
    </Suspense>
  )
}
