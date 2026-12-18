'use client'
import EbarimtChoice, { type EbarimtValue } from '@/components/checkout/EbarimtChoice'
import { apiFetch, getToken } from '@/lib/api'
import ArtworkForm from '@/components/site/ArtworkForm'
import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import CheckoutSteps from '@/components/site/CheckoutSteps'
import { useStore } from '@/lib/store'
import { getCartPricingAudit, getCartPricingAuditSummaryMessage, summarizeCartPricingAudit } from '@/lib/cart-pricing-audit'
import { CLIENT_PRICING_SNAPSHOT_VERSION, PRICING_CONTRACT_VERSION } from '@/lib/pricing/snapshot'
import { UB_DISTRICTS, getBrowserLocation } from '@/lib/ub-districts'

const FONT = 'inherit' 
const fmt = (n: number) => new Intl.NumberFormat('mn-MN').format(Math.round(n)) + '₮'

const inp: React.CSSProperties = {
  width: '100%', padding: '13px 14px', border: '1px solid #D1D5DB',
  borderRadius: 12, background: '#fff', color: 'var(--text)',
  // 16px — iPhone дээр талбар дарахад хуудас томордоггүй
  fontSize: 16, boxSizing: 'border-box', fontFamily: FONT, outline: 'none',
}

type B2BAccount = {
  member: { role: string; requires_approval: boolean } | null
  company?: { name: string; discount_rate: number; available: number; net_days: number; registration_no?: string }
  can_order_on_account?: boolean
  blocked_reason?: string | null
}

const PAYMENT_METHODS = [
  { value: 'bonum', label: 'Онлайн төлбөр', desc: 'QPay, банкны апп, Visa/Mastercard — шууд баталгаажна' },
  { value: 'bank', label: 'Банк шилжүүлэг', desc: 'ХХБ дансаар шилжүүлэх' },
  { value: 'invoice', label: 'Нэхэмжлэх (Invoice)', desc: 'Байгууллагын нэр дээр нэхэмжлэх' },
  { value: 'cash', label: 'Бэлэн мөнгө', desc: 'Захиалгаа авахдаа эсвэл хүргэлтээр төлнө — манай ажилтан утсаар баталгаажуулна' },
]

type CheckoutCartItem = {
  id: string
  productId?: string
  product_id?: string
  name: string
  price: number
  qty: number
  quantity?: number
  unit_price?: number
  total_price?: number
  image?: string
  specs?: Record<string, unknown>
}

type CheckoutCartResponse = {
  items?: CheckoutCartItem[]
  total?: number
  total_price?: number
  subtotal_excl_vat?: number
  vat?: number
  vat_rate?: number
  vat_included?: boolean
  pricing_audit?: CartPricingAuditSummary
}

type CartPricingAuditSummary = {
  total_items?: number
  accepted_count?: number
  adjusted_count?: number
  missing_count?: number
  dynamic_count?: number
  catalog_count?: number
  has_adjustments?: boolean
  all_priced?: boolean
}

type LocalCheckoutCartItem = {
  id: string
  productId?: string
  name: string
  price: number
  qty: number
  image?: string
  specs?: Record<string, any>
}

const buildCheckoutSyncSpecs = (item: LocalCheckoutCartItem, productId: string) => {
  const quantity = Math.max(1, Number(item.qty) || 1)
  const unitPrice = Math.round(Number(item.price) || 0)
  const totalPrice = Math.round(unitPrice * quantity)
  const specs = item.specs || {}
  const pricing = specs.pricing && typeof specs.pricing === 'object' ? specs.pricing as Record<string, any> : {}
  const snapshot = specs.pricing_snapshot && typeof specs.pricing_snapshot === 'object'
    ? specs.pricing_snapshot as Record<string, any>
    : {
        source: 'catalog',
        clientSnapshotVersion: CLIENT_PRICING_SNAPSHOT_VERSION,
        pricingContractVersion: PRICING_CONTRACT_VERSION,
        pricingEngine: 'checkout.local-cart-sync',
        product: { id: productId, name: item.name || '' },
        generatedAt: new Date().toISOString(),
      }

  return {
    ...specs,
    product_name: item.name,
    product_image: item.image,
    local_cart_line_id: item.id,
    pricing: {
      ...pricing,
      unit_price: unitPrice,
      total_price: totalPrice,
      quantity,
      vat_included: pricing.vat_included ?? true,
      source: pricing.source || snapshot.source || 'catalog',
      clientSnapshotVersion: pricing.clientSnapshotVersion || CLIENT_PRICING_SNAPSHOT_VERSION,
      pricingContractVersion: pricing.pricingContractVersion || PRICING_CONTRACT_VERSION,
      pricingEngine: pricing.pricingEngine || snapshot.pricingEngine || 'checkout.local-cart-sync',
    },
    pricing_snapshot: {
      ...snapshot,
      total: totalPrice,
      unitPrice,
      spec: {
        ...(snapshot.spec && typeof snapshot.spec === 'object' ? snapshot.spec : {}),
        quantity,
      },
    },
  }
}

function CheckoutInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const quoteId = searchParams.get('quote_id')
  const source = searchParams.get('source') // 'subscription' | 'addon' | 'product' | 'cart' | null
  const planId = searchParams.get('plan_id')
  const billingCycle = (searchParams.get('billing_cycle') || 'monthly') as 'monthly' | 'yearly'
  const addonId = searchParams.get('addon_id')
  const productPricingId = searchParams.get('product_pricing_id')

  const isDigitalPurchase = source === 'subscription' || source === 'addon' || source === 'product'
  const store = useStore()

  const [step, setStep] = useState(1) // 1=form, 2=payment method, 3=pay, 4=done
  // Хүргэлтийн байршил: дүүрэг ба (зөвшөөрвөл) GPS — ойр үйлдвэрт оноох
  const [geo, setGeo] = useState<{ district: string; lat?: number; lng?: number; busy?: boolean; failed?: boolean }>({ district: '' })
  const [form, setForm] = useState({
    customer_name: '', customer_phone: '', customer_email: '',
    product_name: '', quantity: 100, notes: '', delivery_address: '',
  })
  const [payMethod, setPayMethod] = useState('bonum')
  const [ebarimt, setEbarimt] = useState<EbarimtValue>({ type: 'person', reg_no: '', name: '' })
  // Байгууллагын данс (B2B): гишүүн бол «Байгууллагын данс»-аар урьдчилж төлөхгүй захиална
  const [b2b, setB2b] = useState<B2BAccount | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [order, setOrder] = useState<any>(null)
  const [paymentData, setPaymentData] = useState<any>(null)
  const [paymentStatus, setPaymentStatus] = useState<string>('pending')
  const [digitalInfo, setDigitalInfo] = useState<any>(null) // plan/addon/product info
  const [digitalLoading, setDigitalLoading] = useState(isDigitalPurchase)
  const [serverCart, setServerCart] = useState<CheckoutCartResponse | null>(null)
  const [cartLoading, setCartLoading] = useState(false)
  const [cartSyncing, setCartSyncing] = useState(false)
  const [cartSyncError, setCartSyncError] = useState('')
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const cartSyncAttemptedRef = useRef(false)

  useEffect(() => {
    if (isDigitalPurchase || !getToken()) return
    apiFetch<B2BAccount>('/b2b/me/account').then((a) => {
      if (!a?.company) return
      setB2b(a)
      if (a.can_order_on_account) setPayMethod('b2b_account')
    }).catch(() => {})
  }, [isDigitalPurchase])
  const onAccount = payMethod === 'b2b_account'
  const payMethods: Array<{ value: string; label: string; desc: string; disabled?: boolean }> = b2b?.company
    ? [{
        value: 'b2b_account',
        label: `Байгууллагын данс — ${b2b.company.name}`,
        desc: b2b.can_order_on_account
          ? `Урьдчилж төлөхгүй, сарын эцэст нэг нэхэмжлэх (${b2b.company.net_days} хоногт)${b2b.company.discount_rate > 0 ? ` · ${b2b.company.discount_rate}% хөнгөлөлт` : ''}${b2b.member?.requires_approval ? ' · менежер батална' : ''}`
          : (b2b.blocked_reason || 'Одоогоор ашиглах боломжгүй'),
        disabled: !b2b.can_order_on_account,
      }, ...PAYMENT_METHODS]
    : PAYMENT_METHODS

  const serverCartItems = (serverCart?.items || []).map(item => ({
    ...item,
    price: Number(item.price ?? item.unit_price ?? 0),
    qty: Math.max(1, Number(item.qty ?? item.quantity ?? 1) || 1),
  }))
  const storeCartItems = store.cart.map(item => ({
    ...item,
    price: Number(item.price || 0),
    total_price: Number(item.price || 0) * Math.max(1, Number(item.qty) || 1),
  }))
  const cartItems = serverCartItems.length > 0 ? serverCartItems : storeCartItems
  const hasCartItems = cartItems.length > 0
  const regularCheckoutNeedsCart = !quoteId && !isDigitalPurchase
  const hasAuthToken = Boolean(getToken())
  const regularCheckoutRequiresLogin = regularCheckoutNeedsCart && !hasAuthToken
  const regularCheckoutWaitingForCart = regularCheckoutNeedsCart && (cartLoading || cartSyncing) && !hasCartItems
  const regularCheckoutBlocked = regularCheckoutNeedsCart && (
    regularCheckoutRequiresLogin ||
    Boolean(cartSyncError) ||
    (!cartLoading && !cartSyncing && !hasCartItems)
  )
  const digitalCheckoutBlocked = isDigitalPurchase && (digitalLoading || !digitalInfo)
  const stepOneBlocked = digitalCheckoutBlocked || regularCheckoutBlocked || regularCheckoutWaitingForCart
  const showStepOneForm = isDigitalPurchase || Boolean(quoteId) || hasCartItems
  const cartItemCount = cartItems.reduce((sum, item) => sum + item.qty, 0)
  const cartTotal = serverCartItems.length > 0
    ? Math.round(Number(serverCart?.total_price ?? serverCart?.total ?? cartItems.reduce((sum, item) => sum + item.price * item.qty, 0)))
    : Math.round(store.cartTotal())
  const cartSubtotalExclVat = serverCartItems.length > 0 && serverCart?.subtotal_excl_vat != null
    ? Math.round(Number(serverCart.subtotal_excl_vat))
    : Math.round(cartTotal / 1.1)
  const cartVat = serverCartItems.length > 0 && serverCart?.vat != null
    ? Math.round(Number(serverCart.vat))
    : cartTotal - cartSubtotalExclVat
  const cartPricingAudit = serverCart?.pricing_audit || (hasCartItems ? summarizeCartPricingAudit(cartItems) : null)
  const { message: cartPricingAuditMessage, tone: cartPricingAuditTone } = getCartPricingAuditSummaryMessage(cartPricingAudit, cartItems.length)

  // Pre-fill from localStorage user + search params
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user') || '{}')
      setForm(f => ({
        ...f,
        customer_name: u.full_name || u.name || u.username || '',
        customer_email: u.email || '',
        customer_phone: u.phone || '',
        product_name: searchParams.get('product_name') || f.product_name,
        quantity: Number(searchParams.get('quantity')) || f.quantity,
        notes: searchParams.get('note') || f.notes,
      }))
    } catch {}

    // Load digital purchase info
    setDigitalInfo(null)
    if (!isDigitalPurchase) {
      setDigitalLoading(false)
      return
    }
    setDigitalLoading(true)
    if (source === 'subscription' && planId) {
      apiFetch<any>('/subscription/plans').then((plans: any[]) => {
        const plan = plans?.find((p: any) => p.id === planId)
        if (plan) setDigitalInfo({ type: 'subscription', plan, price: billingCycle === 'yearly' ? plan.price_yearly : plan.price_monthly })
      }).catch(() => {}).finally(() => setDigitalLoading(false))
    } else if (source === 'addon' && addonId) {
      apiFetch<any>('/subscription/addons').then((addons: any[]) => {
        const addon = addons?.find((a: any) => a.id === addonId)
        if (addon) setDigitalInfo({ type: 'addon', addon, price: addon.price })
      }).catch(() => {}).finally(() => setDigitalLoading(false))
    } else if (source === 'product' && productPricingId) {
      apiFetch<any>('/subscription/product-pricing').then((products: any[]) => {
        const product = products?.find((p: any) => p.id === productPricingId)
        if (product) setDigitalInfo({ type: 'product', product, price: product.price })
      }).catch(() => {}).finally(() => setDigitalLoading(false))
    } else {
      setDigitalLoading(false)
    }
  }, [])

  useEffect(() => {
    if (quoteId || isDigitalPurchase) return
    if (!getToken()) {
      setServerCart(null)
      setCartLoading(false)
      setCartSyncing(false)
      setCartSyncError('')
      return
    }

    let cancelled = false
    const loadAndSyncCart = async () => {
      setCartLoading(true)
      setCartSyncError('')
      try {
        let data = await apiFetch<CheckoutCartResponse>('/cart')
        if (cancelled) return
        const serverItems = data?.items || []
        // Сагсны хуудсанд тоо ширхэг засахад зөвхөн хөтчийн сагс өөрчлөгддөг — серверийн сагс
        // хуучин хэвээр (жишээ: 200) үлдэж төлбөр рүү буруу тоо очдог байсан. Ялгаатай бол серверийг шинэчилнэ.
        const sig = (rows: Array<{ p: string; q: number; u: number }>) => rows.map(r => `${r.p}:${r.q}:${r.u}`).sort().join('|')
        const storeSig = sig(store.cart.map(item => ({ p: String(item.productId || item.id.split(':')[0]), q: Math.max(1, Number(item.qty) || 1), u: Math.round(Number(item.price) || 0) })))
        const serverSig = sig(serverItems.map((it: any) => ({ p: String(it.product_id ?? it.productId ?? ''), q: Math.max(1, Number(it.quantity ?? it.qty) || 1), u: Math.round(Number(it.unit_price ?? it.price) || 0) })))
        const outOfSync = store.cart.length > 0 && storeSig !== serverSig
        if (outOfSync && !cartSyncAttemptedRef.current) {
          cartSyncAttemptedRef.current = true
          setCartSyncing(true)
          for (const old of serverItems as any[]) {
            if (old?.id) await apiFetch(`/cart/items/${old.id}`, { method: 'DELETE' }).catch(() => {})
          }
          for (const item of store.cart) {
            const productId = item.productId || item.id.split(':')[0]
            if (!productId) continue
            await apiFetch('/cart/items', {
              method: 'POST',
              body: {
                product_id: productId,
                quantity: Math.max(1, Number(item.qty) || 1),
                unit_price: Math.round(Number(item.price) || 0),
                specs: buildCheckoutSyncSpecs(item, productId),
              },
            })
          }
          data = await apiFetch<CheckoutCartResponse>('/cart')
        }
        if (!cancelled) setServerCart(data)
      } catch (e: any) {
        if (!cancelled) {
          setServerCart(null)
          setCartSyncError(e?.message || 'Сагсыг сервертэй sync хийхэд алдаа гарлаа')
        }
      } finally {
        if (!cancelled) {
          setCartLoading(false)
          setCartSyncing(false)
        }
      }
    }
    void loadAndSyncCart()

    return () => { cancelled = true }
  }, [quoteId, isDigitalPurchase, store.cart])

  // Poll payment status
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  const startPolling = (invoiceCode: string) => {
    if (pollRef.current) clearInterval(pollRef.current)
    pollRef.current = setInterval(async () => {
      try {
        const res = await apiFetch<any>(`/payment/status/${invoiceCode}`)
        if (res?.status === 'paid' || res?.status === 1 || res?.status === 'PAID') {
          setPaymentStatus('paid')
          if (pollRef.current) clearInterval(pollRef.current)
          onOrderSuccess()
        }
      } catch {}
    }, 5000)
  }

  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }))

  const makeIdempotencyKey = () =>
    (typeof crypto !== 'undefined' && (crypto as any).randomUUID)
      ? (crypto as any).randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`

  const submitOrder = async () => {
    if (!form.customer_name || !form.customer_phone) {
      setError('Нэр, утасны дугаараа оруулна уу'); return
    }
    setSaving(true); setError('')
    try {
      // ── Digital purchases (subscription/addon/product) ──
      if (isDigitalPurchase && digitalInfo) {
        let result: any
        if (source === 'subscription' && planId) {
          result = await apiFetch<any>('/subscription/subscribe', {
            method: 'POST',
            body: { plan_id: planId, billing_cycle: billingCycle },
          })
        } else if (source === 'addon' && addonId) {
          result = await apiFetch<any>('/subscription/addons/purchase', {
            method: 'POST',
            body: { addon_id: addonId },
          })
        } else if (source === 'product' && productPricingId) {
          // Product pricing — create as subscription or one-time purchase
          result = await apiFetch<any>('/subscription/subscribe', {
            method: 'POST',
            body: { plan_id: productPricingId, billing_cycle: 'monthly' },
          })
        }
        setOrder({
          id: result?.id || 'digital',
          total_price: digitalInfo.price,
          ...result,
        })
        setStep(3)
        // For digital: skip payment flow, mark as success directly
        setTimeout(() => onOrderSuccess(), 1500)
        return
      }

      // ── Regular order / quote flow ──
      if (isDigitalPurchase) {
        setError(digitalLoading ? 'Дижитал үйлчилгээний мэдээлэл ачаалж байна' : 'Дижитал үйлчилгээний мэдээлэл олдсонгүй')
        return
      }

      if (regularCheckoutBlocked) {
        setError(regularCheckoutRequiresLogin
          ? 'Захиалга өгөхийн тулд эхлээд нэвтэрнэ үү'
          : cartSyncError || 'Захиалга үүсгэхийн тулд эхлээд сагсанд бараа нэмнэ үү')
        return
      }

      if (cartLoading || cartSyncing) {
        setError('Сагс сервертэй sync хийж дууссаны дараа үргэлжлүүлнэ үү')
        return
      }

      // Idempotency: same key prevents double-orders if the user double-clicks
      // or the network retries. Stored on the form for the lifetime of this view.
      const quoteIdemHeaders = { 'X-Idempotency-Key': `quote-${makeIdempotencyKey()}` }
      const confirmIdemHeaders = { 'X-Idempotency-Key': `confirm-${makeIdempotencyKey()}` }

      // Canonical pipeline: must always go through cart → quote → confirm.
      // If the user arrived without a quoteId (e.g. came directly from cart),
      // we generate the quote here from their current cart, then confirm it.
      let activeQuoteId = quoteId
      if (!activeQuoteId) {
        const quote = await apiFetch<any>('/cart/quote', { method: 'POST', headers: quoteIdemHeaders })
        activeQuoteId = quote?.quotation_id || quote?.id
        if (!activeQuoteId) {
          throw new Error('Үнийн санал үүсгэж чадсангүй')
        }
      }
      // Pull the agent referral code captured by /s/{code} or /register?ref=
      // so guest-style checkouts (logged in without registration via ref)
      // still credit the agent.
      const refCode = (typeof window !== 'undefined') ? (localStorage.getItem('bp_referral_code') || undefined) : undefined

      const data = await apiFetch<any>('/cart/quote/confirm', {
        method: 'POST',
        headers: confirmIdemHeaders,
        body: {
          quotation_id: activeQuoteId,
          payment_method: payMethod,
          customer_name: form.customer_name,
          customer_phone: form.customer_phone,
          customer_email: form.customer_email,
          shipping_address: [UB_DISTRICTS.find(d => d.code === geo.district)?.name || geo.district, form.delivery_address].filter(Boolean).join(', '),
          delivery_district: geo.district || undefined,
          delivery_lat: geo.lat,
          delivery_lng: geo.lng,
          referral_code: refCode,
          ebarimt: ebarimt.type === 'company' ? ebarimt : { type: 'person' },
        },
      })
      const orderData = data?.data || data
      setOrder(orderData)
      try { window.fbq?.('track', 'Purchase', { value: Math.round(Number(orderData?.total_price ?? orderData?.total ?? cartTotal) || 0), currency: 'MNT', content_ids: [String(orderData?.order_number || orderData?.id || '')], content_type: 'product', num_items: cartItemCount }) } catch {}

      // Bonum (QPay, карт): төлбөрийн хуудас руу шилжинэ. Захиалга webhook-оор «төлөгдсөн» болно.
      if (payMethod === 'bonum' && orderData?.id && Number(orderData?.total_price) > 0) {
        const q = new URLSearchParams({
          orderId: String(orderData.id),
          amount: String(Math.round(Number(orderData.total_price))),
          desc: `BizPrint захиалга #${String(orderData.order_number || orderData.id).slice(0, 12)}`,
        })
        router.push(`/checkout/pay?${q.toString()}`)
        return
      }

      // Create payment (байгууллагын дансаар бол төлбөр сарын нэхэмжлэхээр — энд үүсгэхгүй)
      if (orderData?.id && orderData?.total_price && payMethod !== 'b2b_account') {
        try {
          const payRes = await apiFetch<any>('/payment/create', {
            method: 'POST',
            body: {
              orderId: orderData.id,
              amount: Number(orderData.total_price),
              method: payMethod,
            },
          })
          setPaymentData(payRes)

          const invoiceCode = payRes?.invoice_code || payRes?.invoiceNo
          if (invoiceCode && payMethod !== 'cash') {
            startPolling(invoiceCode)
          }
        } catch (e) {
          console.log('Payment creation note:', (e as any).message)
        }
      }

      setStep(3)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  // Meta Pixel: сагстай checkout-д нэг удаа InitiateCheckout
  const fbCheckoutSent = useRef(false)
  useEffect(() => {
    if (fbCheckoutSent.current || !hasCartItems || cartTotal <= 0) return
    fbCheckoutSent.current = true
    try { window.fbq?.('track', 'InitiateCheckout', { value: cartTotal, currency: 'MNT', num_items: cartItemCount }) } catch {}
  }, [hasCartItems, cartTotal, cartItemCount])

  // Clear cart on successful order
  // Бэлэн төлбөрийн захиалга үүссэн даруйд сагсыг хоосолно (төлбөр хүлээх шаардлагагүй)
  useEffect(() => {
    if (step === 3 && order && (payMethod === 'cash' || payMethod === 'b2b_account')) store.clearCart()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, order, payMethod])

  const onOrderSuccess = () => {
    store.clearCart()
    setStep(4)
  }

  // Step 4 — Payment confirmed
  if (step === 4) {
    return (
      <div style={{ maxWidth: 560, margin: '80px auto', padding: '0 24px', textAlign: 'center', fontFamily: FONT }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: 40 }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></div>
          <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 12px' }}>
            {isDigitalPurchase ? 'Амжилттай идэвхжлээ!' : 'Төлбөр амжилттай!'}
          </h2>
          <p style={{ color: 'var(--text2)', fontSize: 15, margin: '0 0 24px' }}>
            {isDigitalPurchase
              ? 'Таны дижитал үйлчилгээ идэвхжлээ. Dashboard-аас ашиглах боломжтой.'
              : 'Таны захиалга баталгаажлаа. Хэвлэх эхээ илгээсний дараа үйлдвэрт шилжинэ.'}
          </p>
          {!isDigitalPurchase && order?.id && (
            <div style={{ background: '#F5F5F5', borderRadius: 16, padding: 20, margin: '0 0 24px' }}>
              <ArtworkForm orderId={order.id} defaultEmail={form.customer_email} />
            </div>
          )}
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => router.push(isDigitalPurchase ? '/dashboard/customer/subscription' : '/dashboard/orders')} style={{
              flex: 1, padding: '14px', background: '#D9531F', color: '#fff', border: 'none',
              borderRadius: 999, fontWeight: 700, fontSize: 14, cursor: 'pointer',
            }}>{isDigitalPurchase ? 'Эрх & Багц' : 'Захиалга харах'}</button>
            <button onClick={() => router.push('/')} style={{
              flex: 1, padding: '14px', background: 'var(--surface2)', color: 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 999, fontWeight: 600, fontSize: 14, cursor: 'pointer',
            }}>Нүүр хуудас</button>
          </div>
        </div>
      </div>
    )
  }

  // Step 3 — Show payment details
  if (step === 3 && order) {
    return (
      <div style={{ maxWidth: 560, margin: '60px auto', padding: '0 24px', fontFamily: FONT }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: 32 }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></div>
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 8px' }}>Захиалга үүслээ!</h2>
            <p style={{ color: 'var(--text2)', fontSize: 14, margin: 0 }}>
              Дугаар: <strong>#{(order.id || '').slice(-8).toUpperCase()}</strong>
            </p>
          </div>

          {order.total_price && (
            <div style={{ textAlign: 'center', fontSize: 32, fontWeight: 800, color: '#D9531F', marginBottom: 24 }}>
              {fmt(order.total_price)}
            </div>
          )}

          {/* Bank transfer details */}
          {payMethod === 'bank' && paymentData && (
            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <p style={{ fontWeight: 700, fontSize: 15, margin: '0 0 14px', color: '#1E40AF' }}>Банк шилжүүлгийн мэдээлэл</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#3B82F6' }}>Банк:</span>
                  <span style={{ fontWeight: 600, color: '#1E3A5F' }}>{paymentData.bank || 'ХХБ'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#3B82F6' }}>IBAN:</span>
                  <span style={{ fontWeight: 600, color: '#1E3A5F' }}>{paymentData.iban || '—'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#3B82F6' }}>Данс:</span>
                  <span style={{ fontWeight: 700, color: '#1E3A5F', letterSpacing: 1 }}>{paymentData.accountNumber || '—'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#3B82F6' }}>Нэр:</span>
                  <span style={{ fontWeight: 600, color: '#1E3A5F' }}>{paymentData.accountName || '—'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#3B82F6' }}>Дүн:</span>
                  <span style={{ fontWeight: 800, color: '#1E3A5F' }}>{fmt(paymentData.amount || order.total_price)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', background: '#DBEAFE', borderRadius: 8, padding: '8px 12px' }}>
                  <span style={{ color: '#3B82F6' }}>Гүйлгээний утга:</span>
                  <span style={{ fontWeight: 800, color: '#1E40AF' }}>{paymentData.description || paymentData.invoice_code}</span>
                </div>
              </div>
              <p style={{ fontSize: 12, color: '#3B82F6', marginTop: 12, marginBottom: 0 }}>
                Гүйлгээний утга дээр дээрх кодыг заавал бичнэ үү!
              </p>
            </div>
          )}

          {/* QR code */}
          {payMethod === 'qr' && paymentData && (
            <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 14, padding: 20, marginBottom: 20, textAlign: 'center' }}>
              <p style={{ fontWeight: 700, fontSize: 15, margin: '0 0 12px', color: '#166534' }}>QR кодоор төлөх</p>
              {paymentData.qrImage ? (
                <img src={`data:image/png;base64,${paymentData.qrImage}`} alt="QR" style={{ width: '100%', maxWidth: 200, height: 'auto', margin: '0 auto 12px', display: 'block', borderRadius: 8 }} />
              ) : (
                <p style={{ fontSize: 13, color: '#166534' }}>QR код үүсгэгдэж байна...</p>
              )}
              <p style={{ fontSize: 12, color: '#15803D', margin: 0 }}>Банкны аппаар QR код уншуулна уу</p>
            </div>
          )}

          {/* Cash — хэрэглэгч өөрөө баталгаажуулахгүй: ажилтан холбогдож захиалга, төлбөрийг баталгаажуулна */}
          {payMethod === 'cash' && (
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <p style={{ fontWeight: 700, fontSize: 15, margin: '0 0 8px', color: '#92400E' }}>Бэлэн төлбөр — баталгаажуулалт хүлээгдэж байна</p>
              <ol style={{ fontSize: 13, color: '#92400E', margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                <li>Манай ажилтан ажлын цагаар {form.customer_phone ? <b>{form.customer_phone}</b> : 'таны утас'} руу холбогдож захиалга, файлыг тань тодруулна.</li>
                <li>Баталгаажсаны дараа хэвлэлд орно.</li>
                <li>Төлбөрийг захиалгаа авахдаа эсвэл хүргэлтээр бэлнээр төлнө.</li>
              </ol>
              <p style={{ fontSize: 12, color: '#B45309', margin: '10px 0 0' }}>Яаралтай бол 7200-0444 утсаар холбогдоно уу.</p>
            </div>
          )}

          {/* Байгууллагын данс */}
          {payMethod === 'b2b_account' && (
            <div style={{ background: '#FFF2EC', border: '1px solid #FBD3C1', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <p style={{ fontWeight: 700, fontSize: 15, margin: '0 0 8px', color: '#B8431A' }}>
                {order.options?.b2b?.approval === 'pending' ? 'Менежерийн батлалт хүлээгдэж байна' : 'Байгууллагын дансанд бүртгэгдлээ'}
              </p>
              <ul style={{ fontSize: 13, color: '#B8431A', margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                {order.options?.b2b?.approval === 'pending'
                  ? <li>Байгууллагын менежер батлангуут ажил эхэлнэ — танд мэдэгдэл ирнэ.</li>
                  : <li>Ажил шууд эхэлсэн. Явцыг «Миний захиалга»-аас харна.</li>}
                <li>Төлбөрийг {order.options?.b2b?.company_name || 'байгууллага'} сарын эцсийн нэхэмжлэхээр нэг дор төлнө.</li>
                {Number(order.options?.b2b?.discount_amount) > 0 && <li>Хөнгөлөлт: −{fmt(order.options.b2b.discount_amount)} ({order.options.b2b.discount_rate}%)</li>}
                <li>И-баримт байгууллагын регистрээр гарна.</li>
              </ul>
            </div>
          )}

          {/* Payment status */}
          {payMethod !== 'cash' && payMethod !== 'b2b_account' && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '12px', borderRadius: 10,
              background: paymentStatus === 'paid' ? '#DCFCE7' : '#FEF9C3',
              marginBottom: 20,
            }}>
              {paymentStatus === 'paid' ? (
                <span style={{ fontSize: 14, color: '#166534', fontWeight: 600 }}>Төлбөр баталгаажсан</span>
              ) : (
                <>
                  <div style={{ width: 16, height: 16, border: '2px solid #F59E0B', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  <span style={{ fontSize: 14, color: '#92400E', fontWeight: 600 }}>Төлбөр хүлээж байна...</span>
                </>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => router.push(payMethod === 'b2b_account' ? '/dashboard/customer/orders' : '/dashboard/orders')} style={{
              flex: 1, padding: '14px', background: '#D9531F', color: '#fff', border: 'none',
              borderRadius: 999, fontWeight: 700, fontSize: 14, cursor: 'pointer',
            }}>Захиалга харах</button>
            <button onClick={() => router.push('/')} style={{
              flex: 1, padding: '14px', background: 'var(--surface2)', color: 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 999, fontWeight: 600, fontSize: 14, cursor: 'pointer',
            }}>Нүүр хуудас</button>
          </div>
        </div>

        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '20px 16px 56px', fontFamily: FONT }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: '#D9531F', fontSize: 15, cursor: 'pointer', marginBottom: 12, padding: 0 }}>
          ← Буцах
        </button>
        <h1 style={{ fontSize: 26, fontWeight: 600, margin: '0 0 12px', letterSpacing: '-0.02em' }}>
          {isDigitalPurchase ? 'Дижитал үйлчилгээ авах' : 'Захиалга өгөх'}
        </h1>

        {!isDigitalPurchase && <CheckoutSteps current={step === 1 ? 1 : 2} />}
      </div>

      {/* Step 1 — Customer Info */}
      {step === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {showStepOneForm && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
            <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 700 }}>Хэрэглэгчийн мэдээлэл</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
              <div>
                <label style={{ fontSize: 14, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Нэр *</label>
                <input style={inp} autoComplete="name" placeholder="Овог нэр" value={form.customer_name} onChange={e => set('customer_name', e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 14, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Утасны дугаар *</label>
                <input style={inp} type="tel" inputMode="tel" autoComplete="tel" placeholder="9999 9999" value={form.customer_phone} onChange={e => set('customer_phone', e.target.value)} />
              </div>
              <div style={{ gridColumn: '1/-1' }}>
                <label style={{ fontSize: 14, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Имэйл</label>
                <input style={inp} type="email" inputMode="email" autoComplete="email" placeholder="email@example.com" value={form.customer_email} onChange={e => set('customer_email', e.target.value)} />
              </div>
              <div style={{ gridColumn: '1/-1' }}>
                <label style={{ fontSize: 14, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Хүргэлтийн хаяг</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  {/* Дүүрэг/байршлаар таны захиалгыг хамгийн ойр үйлдвэрт оноож, хүргэлтийг хурдасгана */}
                  <select style={{ ...inp, flex: '1 1 180px', cursor: 'pointer' }} value={geo.district} onChange={e => setGeo(g => ({ ...g, district: e.target.value }))} aria-label="Дүүрэг">
                    <option value="">Дүүрэг сонгох</option>
                    {UB_DISTRICTS.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
                    <option value="Орон нутаг">Орон нутаг</option>
                  </select>
                  <button type="button" onClick={async () => { setGeo(g => ({ ...g, busy: true })); const p = await getBrowserLocation(); setGeo(g => ({ ...g, busy: false, lat: p?.lat, lng: p?.lng, failed: !p })) }}
                    style={{ ...inp, flex: '0 0 auto', width: 'auto', cursor: 'pointer', fontWeight: 500, color: geo.lat ? '#047857' : '#374151' }}>
                    {geo.busy ? 'Хайж байна…' : geo.lat ? '✓ Байршил авлаа' : '📍 Миний байршил'}
                  </button>
                </div>
                {geo.failed && <p style={{ fontSize: 12.5, color: '#B45309', margin: '0 0 6px' }}>Байршил авч чадсангүй — дүүргээ сонгоход хангалттай.</p>}
                <input style={inp} placeholder="Хороо, Байр, Орц, тоот..." value={form.delivery_address} onChange={e => set('delivery_address', e.target.value)} />
              </div>
              {onAccount && b2b?.company
                ? <div style={{ gridColumn: '1/-1', fontSize: 13, color: 'var(--text2)', background: 'var(--surface2)', borderRadius: 12, padding: '12px 14px' }}>И-баримт: <b>{b2b.company.name}</b>{b2b.company.registration_no ? ` (${b2b.company.registration_no})` : ''} — байгууллагын нэр дээр</div>
                : <EbarimtChoice value={ebarimt} onChange={setEbarimt} />}
            </div>
          </div>
          )}

          {/* Digital purchase summary */}
          {isDigitalPurchase && digitalLoading && (
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Дижитал үйлчилгээ ачаалж байна...</h3>
            </div>
          )}

          {isDigitalPurchase && !digitalLoading && !digitalInfo && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 16, padding: 24 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700, color: '#DC2626' }}>Мэдээлэл олдсонгүй</h3>
              <p style={{ color: '#991B1B', fontSize: 14, lineHeight: 1.6, margin: 0 }}>
                Сонгосон багц эсвэл нэмэлт эрх олдсонгүй. Dashboard-оос дахин сонгоно уу.
              </p>
            </div>
          )}

          {isDigitalPurchase && digitalInfo && (
            <div style={{ background: '#FFF2EC', border: '1px solid #BFD3F7', borderRadius: 16, padding: 24 }}>
              <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 700 }}>
                {digitalInfo.type === 'subscription' ? 'Багц' : digitalInfo.type === 'addon' ? 'Нэмэлт эрх' : 'Дижитал бүтээгдэхүүн'}
              </h3>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                    {digitalInfo.plan?.name || digitalInfo.addon?.name || digitalInfo.product?.name}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 4 }}>
                    {digitalInfo.plan?.description || digitalInfo.addon?.description || digitalInfo.product?.description}
                  </div>
                  {digitalInfo.type === 'subscription' && (
                    <div style={{ fontSize: 12, color: '#D9531F', marginTop: 4, fontWeight: 600 }}>
                      {billingCycle === 'yearly' ? 'Жилийн төлбөр' : 'Сарын төлбөр'}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#D9531F' }}>
                  {digitalInfo.price === 0 ? 'Үнэгүй' : fmt(digitalInfo.price)}
                </div>
              </div>
            </div>
          )}

          {/* Cart items summary OR manual form */}
          {!quoteId && !isDigitalPurchase && (
            (cartLoading || cartSyncing) && !hasCartItems ? (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                  Сагс ачаалж байна...
                </h3>
              </div>
            ) : hasCartItems ? (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
                <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 700 }}>Сагсны бараа ({cartItemCount} ш)</h3>
                {false && cartPricingAuditMessage && (
                  <div style={{
                    marginBottom: 12,
                    border: `1px solid ${cartPricingAuditTone === 'warning' ? '#F59E0B' : cartPricingAuditTone === 'success' ? '#10B981' : '#BFDBFE'}`,
                    background: cartPricingAuditTone === 'warning' ? '#FFFBEB' : cartPricingAuditTone === 'success' ? '#ECFDF5' : '#EFF6FF',
                    color: cartPricingAuditTone === 'warning' ? '#92400E' : cartPricingAuditTone === 'success' ? '#047857' : '#1D4ED8',
                    borderRadius: 10,
                    padding: '10px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                  }}>
                    {cartPricingAuditMessage}
                  </div>
                )}
                {(cartSyncing || cartSyncError) && !regularCheckoutRequiresLogin && (
                  <div style={{
                    marginBottom: 12,
                    border: `1px solid ${cartSyncError || regularCheckoutRequiresLogin ? '#F59E0B' : '#BFDBFE'}`,
                    background: cartSyncError || regularCheckoutRequiresLogin ? '#FFFBEB' : '#EFF6FF',
                    color: cartSyncError || regularCheckoutRequiresLogin ? '#92400E' : '#1D4ED8',
                    borderRadius: 10,
                    padding: '10px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                  }}>
                    {cartSyncError
                      ? `Сагсыг хадгалахад алдаа гарлаа: ${cartSyncError}. Хуудсаа дахин ачаална уу, эсвэл 7200-0444 руу залгана уу.`
                      : 'Сагсыг шалгаж байна...'}
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {cartItems.map(item => {
                    const audit = getCartPricingAudit(item)
                    return (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: 'var(--surface2)', borderRadius: 10, border: '1px solid var(--border)' }}>
                      {item.image && <img src={item.image} alt={item.name} style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover' }} />}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--text3)' }}>{fmt(item.price)} × {item.qty}</div>
                        <div style={{
                          display: 'none',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 6,
                          padding: '4px 8px',
                          borderRadius: 999,
                          background: audit.background,
                          color: audit.color,
                          fontSize: 11,
                          fontWeight: 700,
                        }}>
                          <span>{audit.label}</span>
                          <span style={{ opacity: 0.75, fontWeight: 600 }}>{audit.detail}</span>
                        </div>
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#D9531F', whiteSpace: 'nowrap' }}>{fmt(item.price * item.qty)}</div>
                    </div>
                    )
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16, paddingTop: 12, borderTop: '2px solid var(--border)', fontSize: 14 }}>
                  <span style={{ color: 'var(--text2)' }}>НӨАТгүй дүн:</span>
                  <span style={{ fontWeight: 600 }}>{fmt(cartSubtotalExclVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 14 }}>
                  <span style={{ color: 'var(--text2)' }}>НӨАТ (10%):</span>
                  <span style={{ fontWeight: 600 }}>{fmt(cartVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 16 }}>
                  <span style={{ fontWeight: 700 }}>Нийт дүн:</span>
                  <span style={{ fontWeight: 800, color: '#D9531F', fontSize: 20 }}>{fmt(cartTotal)}</span>
                </div>
                <div style={{ marginTop: 12 }}>
                  <label style={{ fontSize: 14, fontWeight: 500, color: '#374151', display: 'block', marginBottom: 6 }}>Нэмэлт тайлбар</label>
                  <input style={inp} placeholder="Нэмэлт тайлбар..." value={form.notes} onChange={e => set('notes', e.target.value)} />
                </div>
              </div>
            ) : (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 700 }}>Сагс хоосон байна</h3>
                <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, margin: '0 0 18px' }}>
                  Захиалга баталгаажуулахын тулд эхлээд бүтээгдэхүүн сонгож сагсанд нэмнэ үү.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button onClick={() => router.push('/shop')} style={{
                    padding: '11px 18px', background: '#D9531F', color: '#fff', border: 'none',
                    borderRadius: 999, fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: FONT,
                  }}>
                    Дэлгүүр үзэх
                  </button>
                  <button onClick={() => router.push('/quote')} style={{
                    padding: '11px 18px', background: 'var(--surface2)', color: 'var(--text)',
                    border: '1px solid var(--border)', borderRadius: 999, fontWeight: 600,
                    fontSize: 14, cursor: 'pointer', fontFamily: FONT,
                  }}>
                    Үнийн санал авах
                  </button>
                </div>
              </div>
            )
          )}

          {error && <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '12px 16px', color: '#DC2626', fontSize: 14 }}>{error}</div>}

          {showStepOneForm && regularCheckoutRequiresLogin && (
            <div style={{ background: '#FFF2EC', border: '1px solid #BFD3F7', borderRadius: 16, padding: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>Захиалга өгөхийн тулд нэвтэрнэ үү</div>
              <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6, margin: '0 0 14px' }}>
                Таны сагс хадгалагдсан. Нэвтэрсний (эсвэл 1 минутад бүртгүүлсний) дараа энэ хуудас руу автоматаар буцаж ирээд төлбөрөө төлнө.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={() => router.push('/login?next=' + encodeURIComponent('/checkout'))} style={{
                  padding: '14px 10px', background: '#D9531F', color: '#fff', border: 'none', borderRadius: 12,
                  fontWeight: 700, fontSize: 15, cursor: 'pointer',
                }}>Нэвтрэх</button>
                <button onClick={() => router.push('/register?next=' + encodeURIComponent('/checkout'))} style={{
                  padding: '14px 10px', background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)',
                  borderRadius: 999, fontWeight: 700, fontSize: 15, cursor: 'pointer',
                }}>Бүртгүүлэх</button>
              </div>
              <a href="tel:72000444" style={{ display: 'block', textAlign: 'center', marginTop: 12, fontSize: 13, color: 'var(--text2)' }}>
                Эсвэл утсаар захиалах: <b>7200-0444</b>
              </a>
            </div>
          )}

          {showStepOneForm && !regularCheckoutRequiresLogin && (
          <button
            onClick={() => {
              if (digitalCheckoutBlocked) {
                setError(digitalLoading ? 'Дижитал үйлчилгээний мэдээлэл ачаалж байна' : 'Дижитал үйлчилгээний мэдээлэл олдсонгүй')
                return
              }
              if (regularCheckoutBlocked) {
                setError(regularCheckoutRequiresLogin
                  ? 'Захиалга өгөхийн тулд эхлээд нэвтэрнэ үү'
                  : cartSyncError || 'Захиалга үүсгэхийн тулд эхлээд сагсанд бараа нэмнэ үү')
                return
              }
              const phoneDigits = form.customer_phone.replace(/\D/g, '')
              if (!form.customer_name.trim() || phoneDigits.length < 8) {
                setError(!form.customer_name.trim() ? 'Нэрээ оруулна уу' : 'Утасны дугаараа зөв оруулна уу (8 оронтой) — манай ажилтан энэ дугаараар холбогдоно')
                return
              }
              if (ebarimt.type === 'company' && !/^\d{7}$/.test(ebarimt.reg_no)) {
                setError('И-баримтын байгууллагын регистрийг 7 оронтойгоор оруулна уу')
                return
              }
              setError('')
              setStep(2)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            disabled={stepOneBlocked}
            style={{
            padding: '16px', background: stepOneBlocked ? '#ccc' : '#D9531F', color: '#fff', border: 'none',
            borderRadius: 999, fontWeight: 700, fontSize: 16, cursor: stepOneBlocked ? 'not-allowed' : 'pointer',
          }}>
            Үргэлжлүүлэх →
          </button>
          )}
        </div>
      )}

      {/* Step 2 — Payment method / Confirm */}
      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {!isDigitalPurchase && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
            <h3 style={{ margin: '0 0 20px', fontSize: 16, fontWeight: 700 }}>Төлбөрийн арга</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {payMethods.map(m => (
                <div key={m.value} onClick={() => { if (!m.disabled) setPayMethod(m.value) }} aria-disabled={m.disabled || undefined} style={{
                  border: `2px solid ${payMethod === m.value ? '#D9531F' : 'var(--border)'}`,
                  borderRadius: 12, padding: '16px 20px', cursor: m.disabled ? 'not-allowed' : 'pointer', opacity: m.disabled ? 0.55 : 1,
                  background: payMethod === m.value ? '#FFF2EC' : 'var(--surface2)',
                  display: 'flex', alignItems: 'center', gap: 16,
                }}>
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', border: `2px solid ${payMethod === m.value ? '#D9531F' : 'var(--border2)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    {payMethod === m.value && <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#D9531F' }} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{m.label}</div>
                    <div style={{ fontSize: 13, color: 'var(--text2)', marginTop: 2 }}>{m.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          )}

          {/* Summary */}
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 24 }}>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 700 }}>Захиалгын хураангуй</h3>
            <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text2)' }}>Нэр:</span>
                <span style={{ fontWeight: 600 }}>{form.customer_name || '—'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text2)' }}>Утас:</span>
                <span style={{ fontWeight: 600 }}>{form.customer_phone || '—'}</span>
              </div>
              {isDigitalPurchase && digitalInfo ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>Үйлчилгээ:</span>
                    <span style={{ fontWeight: 600 }}>{digitalInfo.plan?.name || digitalInfo.addon?.name || digitalInfo.product?.name}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
                    <span style={{ fontWeight: 700 }}>Нийт:</span>
                    <span style={{ fontWeight: 800, color: '#D9531F', fontSize: 18 }}>{digitalInfo.price === 0 ? 'Үнэгүй' : fmt(digitalInfo.price)}</span>
                  </div>
                </>
              ) : (
                <>
                  {hasCartItems ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text2)' }}>Бараа:</span>
                        <span style={{ fontWeight: 600 }}>{cartItemCount} ширхэг ({cartItems.length} төрөл)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
                        <span style={{ color: 'var(--text2)' }}>НӨАТгүй дүн:</span>
                        <span style={{ fontWeight: 600 }}>{fmt(cartSubtotalExclVat)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text2)' }}>НӨАТ (10%):</span>
                        <span style={{ fontWeight: 600 }}>{fmt(cartVat)}</span>
                      </div>
                      {onAccount && (b2b?.company?.discount_rate || 0) > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857' }}>
                          <span>Байгууллагын хөнгөлөлт ({b2b!.company!.discount_rate}%):</span>
                          <span style={{ fontWeight: 700 }}>−{fmt(Math.round(cartTotal * b2b!.company!.discount_rate / 100))}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4 }}>
                        <span style={{ fontWeight: 700 }}>Нийт:</span>
                        <span style={{ fontWeight: 800, color: '#D9531F', fontSize: 18 }}>{fmt(onAccount && b2b?.company ? cartTotal - Math.round(cartTotal * b2b.company.discount_rate / 100) : cartTotal)}</span>
                      </div>
                    </>
                  ) : form.product_name ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text2)' }}>Бүтээгдэхүүн:</span>
                      <span style={{ fontWeight: 600 }}>{form.product_name}</span>
                    </div>
                  ) : null}
                </>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text2)' }}>Төлбөр:</span>
                <span style={{ fontWeight: 600 }}>{isDigitalPurchase ? 'Дижитал' : payMethods.find(m => m.value === payMethod)?.label}</span>
              </div>
            </div>
          </div>

          {error && <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '12px 16px', color: '#DC2626', fontSize: 14 }}>{error}</div>}

          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={() => { setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }) }} style={{
              flex: 1, padding: '14px', background: 'var(--surface2)', color: 'var(--text)',
              border: '1px solid var(--border)', borderRadius: 999, fontWeight: 600, fontSize: 14, cursor: 'pointer',
            }}>← Буцах</button>
            <button onClick={submitOrder} disabled={saving} style={{
              flex: 2, padding: '14px', background: saving ? '#ccc' : '#D9531F', color: '#fff',
              border: 'none', borderRadius: 999, fontWeight: 700, fontSize: 16, cursor: saving ? 'default' : 'pointer',
            }}>
              {saving ? 'Илгээж байна...' : isDigitalPurchase ? 'Идэвхжүүлэх' : 'Захиалга баталгаажуулах'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, fontFamily: FONT, textAlign: 'center' }}>Уншиж байна...</div>}>
      <CheckoutInner />
    </Suspense>
  )
}
