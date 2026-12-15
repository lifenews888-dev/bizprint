/**
 * BizPrint — ном, сэтгүүл, каталог, олон нүүртэй хэвлэлийн үнийн томьёо (офсет + дижитал).
 *
 * Хуучин номын тооцоолуурын томьёо: хавтан, машин, цаас, хавтас, нэмэлт ажилбар, хавтаслалт + ашгийн хувь.
 * Багц (signature): A3=2, A4=4, B5/A5=8 нүүр. Үр дүн НӨАТ орсон гэж тооцогдоно.
 *
 * АНХААР: энэ файлын хуулбар backend/src/products/print-engine.ts-д бий (сагсны үнийг серверт дахин бодно).
 * Нэгийг нь засвал нөгөөг нь яг адилхан болго — frontend-ийн тест хоёрыг харьцуулна.
 */

// ─── Default Constants (Admin-editable) ─────────────────────────

export interface PricingConstants {
  // Offset plates
  platePrice: number              // per plate (₮)
  platesPerSignatureColor: number // 8 for 4+4 (CMYK front + back)
  platesPerSignatureBw: number    // 2 for 1+1 (black front + back)

  // Офсет машин (багц бүрд): тохируулга (нэг удаа) + гүйлтийн A3 хуудас тутамд.
  // Тоо ихсэхэд нийт дүн өсөж, ширхгийн үнэ буурна (их тоо бага тооноос хэзээ ч хямд гарахгүй).
  pressMakeready: number
  pressPerSheet: number
  pressMakereadyBw: number
  pressPerSheetBw: number

  // Бидний ашиг: хамгийн багадаа marginPercent (жишээ 0.20 = 20%)
  marginPercent: number
  // Бидний ашиг тоо ширхгээр: их тиражид бага хувь (marginPercent-ээс доош орохгүй)
  marginTiers: { minQty: number; percent: number }[]
  // Түнш үйлдвэрийн ашиг (офсет): өртөг дээр нэмэгдэж үйлдвэрийн үнэ болно
  factoryMarginPercent: number
  // Түнш үйлдвэрээс бидэнд буцаах хувь (үнэд нөлөөлөхгүй — ашгийн тооцоонд)
  partnerRebatePercent: number

  // Paper prices per sheet by GSM range
  paperPrices: { label: string; gsm: number; price: number; kind?: 'offset' | 'art' }[]

  // Paper waste factor
  paperWaste: number              // e.g. 0.05 = 5%

  // Digital per-page prices
  digitalColorPerPage: number
  digitalBwPerPage: number
  // Дижитал тоо хэмжээний хөнгөлөлт: A4-тэй тэнцэх нийт нүүр (тоо × нүүр × хэмжээний коэфф) ≥ minPages бол нүүрний үнэ × factor
  digitalTiers: { minPages: number; factor: number }[]

  // Pages per signature by size
  pagesPerSignature: Record<string, number>

  // Size multiplier — how many A3-equivalent signatures per page
  // Base machine size is A3, so A3=1, A2=2, A1=4, A0=8
  sizeMultiplier: Record<string, number>

  // Post-press: Folding — тайрсны дараа ширхэг бүрийг нугална (₮/ширхэг), захиалгад багадаа foldingMin
  foldingPrices: Record<string, number>
  foldingMin: number

  // Post-press: UV Coating tiers
  uvTiers: { min: number; max: number; price: number }[]

  // Post-press: Die-cutting knife costs by size
  dieKnifePrices: Record<string, number>
  // Die-cutting strike costs
  dieStrikeTiers: { qty: number; price: number }[]

  // Post-press: Embossing
  embossCliche: number
  embossStrikeBase: number     // per 100 copies base
  embossStrikeMin: number      // minimum per 100

  // Post-press: Binding per copy
  bindingPrices: Record<string, number>

  // Хэвлэх аргын дүрэм: үүнээс бага тоонд офсет хийхгүй (зөвхөн дижитал)
  offsetMinQty: number
  // Офсетын хамгийн бага ажил: машинаар гарах A3 хуудас — цөөн бол хэт жижиг ажил тул дижиталаар
  offsetMinSheets: number
  // Дижитал жижиг захиалгын тогтмол зардал (тоо цөөхөн үед хэт хямд гарахаас сэргийлнэ)
  digitalSetupFee: number       // нэг захиалгад: файл шалгах, машин тохируулга (₮)
  digitalCutFee: number         // олон ширхгийг нэг навчинд буулгасан бол тайралт, нэг захиалгад (₮)
  digitalCutPer100Sheets: number // тайралт: 100 навч тутамд нэмэгдэх (₮)
  digitalMinTotal: number       // дижитал захиалгын хамгийн бага нийт дүн, НӨАТ орсон (₮)
}

export const DEFAULT_CONSTANTS: PricingConstants = {
  // 2026-12: цаас — Улаанбаатар Принтийн бөөний үнэ (A3 навч), хавтан/машин/үйлдвэрийн ашиг —
  // албан үнийн жагсаалтын брошурын үнэтэй (300, 500 ш) тааруулсан
  platePrice: 3250,
  platesPerSignatureColor: 8,  // 4+4 CMYK
  platesPerSignatureBw: 2,     // 1+1 Black

  // 2026-12-09: брошур A4 300–500 ш албан үнийн түвшинд үлдээж, тоо өсөхөд нийт дүн буурахгүй болгосон
  pressMakeready: 45000,
  pressPerSheet: 25,
  pressMakereadyBw: 27000,
  pressPerSheetBw: 12,

  marginPercent: 0.2,  // бидний ашиг хамгийн багадаа 20%
  marginTiers: [
    { minQty: 0, percent: 0.35 },
    { minQty: 300, percent: 0.3 },
    { minQty: 1000, percent: 0.25 },
    { minQty: 3000, percent: 0.2 },
  ],
  factoryMarginPercent: 0.3,
  partnerRebatePercent: 0.1,

  paperPrices: [
    // A3 навчны үнэ (₮) — Улаанбаатар Принтийн бөөний үнэ (том хуудаснаас 8 A3); 250, 300 гр тооцоолсон
    // Цаасны төрөл, жин нь үйлдвэрт очих бодит цаастай яг таарна (офсет = бүрэлтгүй, арт = бүрэлттэй гялгар/матт)
    { label: 'Офсет 80 гр (бүрэлтгүй)',  gsm: 80,  price: 66,  kind: 'offset' },
    { label: 'Офсет 100 гр (бүрэлтгүй)', gsm: 100, price: 84,  kind: 'offset' },
    { label: 'Арт 128 гр',               gsm: 128, price: 159, kind: 'art' },
    { label: 'Арт 157 гр',               gsm: 157, price: 220, kind: 'art' },
    { label: 'Арт 200 гр',               gsm: 200, price: 280, kind: 'art' },
    { label: 'Арт 250 гр',               gsm: 250, price: 330, kind: 'art' },
    { label: 'Арт 300 гр',               gsm: 300, price: 400, kind: 'art' },
  ],

  paperWaste: 0.12,

  digitalColorPerPage: 540,   // A4 нүүр (A5 = хагас, A3 = 2 дахин)
  digitalBwPerPage: 180,
  // 2026-12-09: шатлал A4-тэй тэнцэх нүүрээр (A3 = 2, A6 = 0.25); 100 ш A4 хоёр талт = 200 нүүр
  digitalTiers: [
    { minPages: 0, factor: 1 },
    { minPages: 200, factor: 0.9 },
    { minPages: 1000, factor: 0.8 },
    { minPages: 5000, factor: 0.7 },
    { minPages: 20000, factor: 0.6 },
    { minPages: 50000, factor: 0.5 },
  ],

  pagesPerSignature: {
    'A0': 2,
    'B0': 2,
    'A1': 2,
    'B1': 2,
    'A2': 2,
    'B2': 2,
    'A3': 2,
    'B3': 2,
    'A4': 4,
    'B5': 8,
    'A5': 8,
    'DL': 12,   // 99×210 мм — A3 хуудсанд 6 (2 тал = 12)
    'A6': 16,   // 105×148 мм — A3 хуудсанд 8
  },

  // Size multiplier: how many A3-equivalent signatures per page
  // Base machine = A3, so larger sizes cost proportionally more
  sizeMultiplier: {
    'A0': 8,    // A0 = 8× A3
    'B0': 8,
    'A1': 4,    // A1 = 4× A3
    'B1': 4,
    'A2': 2,    // A2 = 2× A3
    'B2': 2,
    'A3': 1,    // Base
    'B3': 1,
    'A4': 1,
    'B5': 1,
    'A5': 1,
    'DL': 1,
    'A6': 1,
  },

  // 2026-12-09: ширхгийн үнэ (өмнө нь A3 навчаар бодож A6 50 ш нугалаа ~700₮ болж байсан)
  foldingPrices: {
    'A3': 60,
    'B3': 70,
    'A4': 40,
    'B5': 35,
    'A5': 30,
    'DL': 30,
    'A6': 25,
  },
  foldingMin: 15000,

  uvTiers: [
    { min: 0,    max: 500,  price: 150000 },
    { min: 501,  max: 1000, price: 170000 },
    { min: 1001, max: 2000, price: 350000 },
    { min: 2001, max: 999999, price: 500000 },
  ],

  dieKnifePrices: {
    'A5': 50000,
    'B5': 50000,
    'A4': 70000,
    'A3': 90000,
    'B3': 90000,
  },

  dieStrikeTiers: [
    { qty: 500,  price: 40000 },
    { qty: 1000, price: 60000 },
    { qty: 2000, price: 100000 },
  ],

  embossCliche: 45000,
  embossStrikeBase: 4000,  // per 100 copies
  embossStrikeMin: 2000,

  bindingPrices: {
    'Зөөлөн хавтас': 1200,
    'Хатуу хавтас': 8500,
    'Супер хавтас': 11000,
    'Спираль': 2500,
  },

  offsetMinQty: 101,
  offsetMinSheets: 40,
  digitalSetupFee: 10000,
  digitalCutFee: 5000,
  digitalCutPer100Sheets: 1500,
  digitalMinTotal: 30000,
}

// ─── Input types ─────────────────────────────────────────────────

export interface CalcInput {
  quantity: number
  totalPages: number
  paperSize: string       // A3, A4, B5, A5, B3
  paperGsm: number
  colorMode: 'color' | 'bw'
  // Post-press options
  folding: boolean
  uvCoating: boolean
  dieCutting: boolean
  embossing: boolean
  bindingType: string     // '' = none, or key from bindingPrices
  // Cover
  hasCover: boolean
  coverGsm: number
  coverColorMode: 'color' | 'bw'
  /** Арт цаасны гадаргуу (офсет цаасанд хамаарахгүй) */
  paperFinish?: PaperFinish
  coverFinish?: PaperFinish
  /** Хэвлэх арга — өгөхгүй бол offsetAllowed дүрмээр автоматаар */
  method?: 'digital' | 'offset'
  /** paperSize === 'custom' үед хуудасны хэмжээ (мм) */
  customW?: number
  customH?: number
}

// ─── Output types ────────────────────────────────────────────────

export interface LineItem {
  key: string
  label: string
  detail: string
  amount: number
}

// Grouped line items for customer-facing view (hides cost breakdown)
export interface GroupedLine {
  key: string
  label: string
  amount: number
}

export interface CalcResult {
  method: 'digital' | 'offset'
  signatures: number
  pagesPerSig: number
  sheetsNeeded: number
  sizeMultiplier: number       // A0=8, A1=4, A2=2, A3=1
  effectiveSignatures: number  // signatures * sizeMultiplier
  lines: LineItem[]            // Full detail (admin only)
  grouped: GroupedLine[]       // Grouped for customer view
  subtotal: number
  total: number
  unitPrice: number
  warnings: string[]
  /** Түнш үйлдвэрийн (гүйцэтгэгчийн) үнэ — бидний ашиггүй */
  factoryPrice: number
  /** Бидний ашиг = үнэ − үйлдвэрийн үнэ × (1 − түншээс авах хувь) */
  profit: number
}

// ─── Calculation engine ──────────────────────────────────────────

export function calculate(input: CalcInput, C: PricingConstants): CalcResult {
  const { paperSize, paperGsm, colorMode } = input
  const quantity = Math.max(1, Math.round(Number(input.quantity) || 1))
  const totalPages = Math.max(1, Math.round(Number(input.totalPages) || 1))
  const warnings: string[] = []
  const lines: LineItem[] = []

  const custom = paperSize === 'custom'
  const pagesPerSig = custom ? 2 : (C.pagesPerSignature[paperSize] || 4)
  const multiplier = custom ? customMultiplier(input.customW, input.customH) : (C.sizeMultiplier?.[paperSize] || 1)
  const isOffset = input.method ? input.method === 'offset' : offsetAllowed(input, C)
  // Нэг талт хуудас ч цаасны бүтэн навч эзэлнэ (хуудсыг 2 нүүрээр тоолно)
  const leafPages = totalPages === 1 ? 2 : totalPages
  // Дижитал нүүрний үнэ A4-тэй харьцуулсан коэффициент (A5 = 0.5, A3 = 2, A2 = 4)
  const pageFactor = (multiplier * 4) / pagesPerSig

  // Validate pages vs signature (нэг хуудсан хэвлэлд хамаагүй)
  if (totalPages > 2 && totalPages % pagesPerSig !== 0) {
    warnings.push(`${totalPages} нүүр нь ${paperSize} хэмжээнд ${pagesPerSig}-аар хуваагдахгүй байна. Ойролцоо утга: ${Math.ceil(totalPages / pagesPerSig) * pagesPerSig}`)
  }

  const rawSignatures = Math.ceil(totalPages / pagesPerSig)
  // Effective signatures = raw signatures × size multiplier
  // A0 page = 8 A3 signatures, A1 = 4, A2 = 2, A3 = 1
  const effectiveSignatures = rawSignatures * multiplier

  // Paper unit price lookup
  const paperEntry = paperOf(C, paperGsm)
  const paperUnitPrice = paperEntry.price

  if (multiplier > 1) {
    warnings.push(`${paperSize} хэмжээ: ×${multiplier} коэффициент (А3 суурь машинаас ${multiplier} дахин том)`)
  }

  if (isOffset) {
    // ═══ OFFSET CALCULATION ═══

    // 1. Plates — color mode determines plate count
    const platesBoth = colorMode === 'color' ? C.platesPerSignatureColor : C.platesPerSignatureBw
    // Нэг талт хэвлэлд зөвхөн нэг талын хавтан (4+0 = 4, 1+0 = 1)
    const platesPerSig = totalPages === 1 ? Math.ceil(platesBoth / 2) : platesBoth
    const plateCount = effectiveSignatures * platesPerSig
    const plateCost = plateCount * C.platePrice
    lines.push({
      key: 'plates',
      label: 'Хавтан (Plate)',
      detail: multiplier > 1
        ? `${rawSignatures} багц × ${multiplier} (${paperSize} коэфф) = ${effectiveSignatures} × ${platesPerSig} хавтан × ${C.platePrice.toLocaleString()}₮`
        : `${effectiveSignatures} багц × ${platesPerSig} хавтан × ${C.platePrice.toLocaleString()}₮`,
      amount: plateCost,
    })

    // 2. Машин: багц бүрийн тохируулга + гүйлтийн хуудас (тоо ихсэхэд нийт дүн өснө)
    const bw = colorMode !== 'color'
    const makeready = bw ? C.pressMakereadyBw : C.pressMakeready
    const perSheet = bw ? C.pressPerSheetBw : C.pressPerSheet
    const runSheets = Math.ceil(quantity * leafPages / pagesPerSig) * multiplier
    const pressCost = effectiveSignatures * makeready + Math.round(runSheets * perSheet)
    lines.push({
      key: 'press',
      label: 'Машин ажиллагаа (Press)',
      detail: `${effectiveSignatures} багц × ${makeready.toLocaleString()}₮ тохируулга + ${runSheets.toLocaleString()} хуудас × ${perSheet}₮`,
      amount: pressCost,
    })

    // 3. Paper — sheets also scaled by multiplier
    const rawSheets = Math.ceil(quantity * leafPages / pagesPerSig)
    const sheetsNeeded = rawSheets * multiplier
    const sheetsWithWaste = Math.ceil(sheetsNeeded * (1 + C.paperWaste))
    const paperCost = sheetsWithWaste * paperUnitPrice
    lines.push({
      key: 'paper',
      label: `Цаас (${paperName(C, paperGsm, input.paperFinish)})`,
      detail: multiplier > 1
        ? `${rawSheets.toLocaleString()} × ${multiplier} = ${sheetsNeeded.toLocaleString()} хуудас + ${(C.paperWaste * 100).toFixed(0)}% = ${sheetsWithWaste.toLocaleString()} × ${paperUnitPrice}₮`
        : `${sheetsNeeded.toLocaleString()} хуудас + ${(C.paperWaste * 100).toFixed(0)}% хаягдал = ${sheetsWithWaste.toLocaleString()} × ${paperUnitPrice}₮`,
      amount: paperCost,
    })

    // Cover pages (if any)
    if (input.hasCover) {
      const coverPaper = paperOf(C, input.coverGsm)
      const coverSheets = Math.ceil(quantity * 1.05) * multiplier
      const coverEffSig = 1 * multiplier
      const coverPlatesPerSig = input.coverColorMode === 'color' ? C.platesPerSignatureColor : C.platesPerSignatureBw
      const coverPlates = coverEffSig * coverPlatesPerSig
      const coverPlateCost = coverPlates * C.platePrice
      const coverBw = input.coverColorMode !== 'color'
      const coverPressCost = coverEffSig * (coverBw ? C.pressMakereadyBw : C.pressMakeready) + Math.round(coverSheets * (coverBw ? C.pressPerSheetBw : C.pressPerSheet))
      const coverPaperCost = coverSheets * coverPaper.price

      lines.push({
        key: 'cover_plates',
        label: 'Хавтас — Хавтан',
        detail: `${coverPlates} хавтан × ${C.platePrice.toLocaleString()}₮`,
        amount: coverPlateCost,
      })
      lines.push({
        key: 'cover_press',
        label: 'Хавтас — Машин',
        detail: `${coverEffSig} багц тохируулга + ${coverSheets.toLocaleString()} хуудас`,
        amount: coverPressCost,
      })
      lines.push({
        key: 'cover_paper',
        label: `Хавтас — Цаас (${input.coverGsm}gsm)`,
        detail: `${coverSheets.toLocaleString()} хуудас × ${coverPaper.price}₮`,
        amount: coverPaperCost,
      })
    }

    // ── Post-press ──

    // Folding
    if (input.folding) lines.push(foldLine(quantity, paperSize, C))

    // UV Coating
    if (input.uvCoating) {
      const uvTier = C.uvTiers.find(t => quantity >= t.min && quantity <= t.max) || C.uvTiers[C.uvTiers.length - 1]
      const uvCost = uvTier.price * multiplier
      lines.push({
        key: 'uv',
        label: 'Лак (UV Coating)',
        detail: multiplier > 1 ? `${uvTier.price.toLocaleString()}₮ × ${multiplier} (${paperSize})` : `${quantity}ш шатлал → ${uvTier.price.toLocaleString()}₮`,
        amount: uvCost,
      })
    }

    // Die-cutting
    if (input.dieCutting) {
      const knifePrice = C.dieKnifePrices[paperSize] || C.dieKnifePrices['A3'] || 70000
      const strikeTier = [...C.dieStrikeTiers].reverse().find(t => quantity <= t.qty * 1.5) || C.dieStrikeTiers[C.dieStrikeTiers.length - 1]
      const dieCost = knifePrice + strikeTier.price
      lines.push({
        key: 'die',
        label: 'Тигел (Die-cutting)',
        detail: `Хутга: ${knifePrice.toLocaleString()}₮ + Цохилт: ${strikeTier.price.toLocaleString()}₮`,
        amount: dieCost,
      })
    }

    // Embossing
    if (input.embossing) {
      const batches = Math.ceil(quantity / 100)
      const perBatch = Math.max(C.embossStrikeMin, C.embossStrikeBase - Math.floor(batches / 5) * 200)
      const embossCost = C.embossCliche + (batches * perBatch)
      lines.push({
        key: 'emboss',
        label: 'Эмбосс (Embossing)',
        detail: `Клише: ${C.embossCliche.toLocaleString()}₮ + ${batches} × ${perBatch.toLocaleString()}₮`,
        amount: embossCost,
      })
    }

    // Binding
    if (input.bindingType && C.bindingPrices[input.bindingType]) {
      const bindPrice = C.bindingPrices[input.bindingType]
      const bindCost = quantity * bindPrice
      lines.push({
        key: 'binding',
        label: `Хавтаслалт (${input.bindingType})`,
        detail: `${quantity} × ${bindPrice.toLocaleString()}₮`,
        amount: bindCost,
      })
    }

    const subtotal = lines.reduce((s, l) => s + l.amount, 0)

    // Түнш үйлдвэрийн ашиг → үйлдвэрийн үнэ, дээр нь бидний ашиг (тоо ширхгээр, багадаа marginPercent)
    const fm = C.factoryMarginPercent || 0
    const factoryAmount = Math.round(subtotal * fm)
    if (fm > 0) {
      lines.push({ key: 'factory_margin', label: `Үйлдвэрийн ашиг (${(fm * 100).toFixed(0)}%)`, detail: `${subtotal.toLocaleString()}₮ × ${(fm * 100).toFixed(0)}%`, amount: factoryAmount })
    }
    const factoryPrice = subtotal + factoryAmount
    const mp = marginFor(quantity, C)
    const marginAmount = Math.round(factoryPrice * mp)
    lines.push({ key: 'margin', label: `Бидний ашиг (${(mp * 100).toFixed(0)}%)`, detail: `${factoryPrice.toLocaleString()}₮ × ${(mp * 100).toFixed(0)}%`, amount: marginAmount })
    const total = factoryPrice + marginAmount

    // ── Grouped lines for customer view ──
    const grouped = buildGroupedLines(lines)

    return {
      method: 'offset',
      signatures: rawSignatures,
      pagesPerSig,
      sizeMultiplier: multiplier,
      effectiveSignatures,
      sheetsNeeded: Math.ceil(quantity * leafPages / pagesPerSig) * multiplier,
      lines,
      grouped,
      subtotal,
      total,
      unitPrice: Math.round(total / quantity),
      warnings,
      factoryPrice,
      profit: total - Math.round(factoryPrice * (1 - (C.partnerRebatePercent || 0))),
    }
  } else {
    // ═══ DIGITAL CALCULATION ═══

    // Нийт хэвлэх нүүр ихсэх тусам нүүрний үнэ шатлалаар буурна
    // Хөнгөлөлтийн шатлал A4-тэй тэнцэх нүүрээр (A3 нүүр = 2, A6 = 0.25) — машины click талбайгаар
    const volume = quantity * totalPages * pageFactor
    const dTier = [...(C.digitalTiers || [])].sort((a, b) => a.minPages - b.minPages).filter((t) => volume >= t.minPages).pop()
    const volFactor = dTier && dTier.factor > 0 ? dTier.factor : 1
    const pricePerPage = Math.round((colorMode === 'color' ? C.digitalColorPerPage : C.digitalBwPerPage) * pageFactor * volFactor)
    const printCost = totalPages * pricePerPage * quantity
    lines.push({
      key: 'print',
      label: `Хэвлэлт (${colorMode === 'color' ? 'Өнгөт' : 'Хар цагаан'})`,
      detail: `${totalPages} нүүр × ${pricePerPage}₮ × ${quantity}ш${volFactor < 1 ? ` (тоо хэмжээний хөнгөлөлт ${Math.round((1 - volFactor) * 100)}%)` : ''}`,
      amount: printCost,
    })

    // Paper
    const sheetsNeeded = Math.ceil(quantity * leafPages / pagesPerSig) * multiplier
    const paperCost = sheetsNeeded * paperUnitPrice
    lines.push({
      key: 'paper',
      label: `Цаас (${paperName(C, paperGsm, input.paperFinish)})`,
      detail: `${sheetsNeeded.toLocaleString()} хуудас × ${paperUnitPrice}₮`,
      amount: paperCost,
    })

    // Cover
    if (input.hasCover) {
      const coverPaper = paperOf(C, input.coverGsm)
      const coverPrintCost = 2 * Math.round((input.coverColorMode === 'color' ? C.digitalColorPerPage : C.digitalBwPerPage) * pageFactor * volFactor) * quantity
      const coverPaperCost = quantity * coverPaper.price
      lines.push({
        key: 'cover_print',
        label: 'Хавтас — Хэвлэлт',
        detail: `2 нүүр × ${quantity}ш`,
        amount: coverPrintCost,
      })
      lines.push({
        key: 'cover_paper',
        label: `Хавтас — Цаас (${input.coverGsm}gsm)`,
        detail: `${quantity} × ${coverPaper.price}₮`,
        amount: coverPaperCost,
      })
    }

    // Binding
    if (input.bindingType && C.bindingPrices[input.bindingType]) {
      const bindPrice = C.bindingPrices[input.bindingType]
      const bindCost = quantity * bindPrice
      lines.push({
        key: 'binding',
        label: `Хавтаслалт (${input.bindingType})`,
        detail: `${quantity} × ${bindPrice.toLocaleString()}₮`,
        amount: bindCost,
      })
    }

    // Нугалаа, тигел — дижитал хэвлэлд ч гар ажилбараар хийгдэнэ (UV лак, эмбосс зөвхөн офсетод)
    if (input.folding) lines.push(foldLine(quantity, paperSize, C))
    if (input.dieCutting) {
      const knifePrice = C.dieKnifePrices[paperSize] || C.dieKnifePrices['A3'] || 70000
      const strike = C.dieStrikeTiers[0]?.price || 40000
      lines.push({ key: 'die', label: 'Тигел (Die-cutting)', detail: `Хутга: ${knifePrice.toLocaleString()}₮ + Цохилт: ${strike.toLocaleString()}₮`, amount: knifePrice + strike })
    }

    // Жижиг захиалгын тогтмол зардал: бэлтгэл (файл, машин) ба тайралт (олон ширхэг нэг навчинд)
    const setupFee = C.digitalSetupFee ?? 0
    if (setupFee > 0) lines.push({ key: 'setup', label: 'Бэлтгэл', detail: 'Файл шалгах, машин тохируулга (нэг захиалгад)', amount: setupFee })
    const multiUp = !input.bindingType && pagesPerSig > 2
    if (multiUp && (C.digitalCutFee ?? 0) > 0) {
      const cut = (C.digitalCutFee || 0) + Math.ceil(sheetsNeeded / 100) * (C.digitalCutPer100Sheets || 0)
      lines.push({ key: 'cut', label: 'Тайралт', detail: `${sheetsNeeded.toLocaleString()} навч — ${pagesPerSig / 2} ширхэг/навч`, amount: cut })
    }

    const subtotal = lines.reduce((s, l) => s + l.amount, 0)

    // Дижитал: нүүрний үнэ нь гүйцэтгэгчийн үнэ — дээр нь бидний ашиг (тоо ширхгээр)
    const mp = marginFor(quantity, C)
    const factoryPrice = subtotal
    const marginAmount = Math.round(subtotal * mp)
    lines.push({ key: 'margin', label: `Бидний ашиг (${(mp * 100).toFixed(0)}%)`, detail: `${subtotal.toLocaleString()}₮ × ${(mp * 100).toFixed(0)}%`, amount: marginAmount })
    let total = subtotal + marginAmount
    // Хамгийн бага захиалгын дүн — цөөн ширхэгт ч ажлын зардал нөхөгдөнө
    const minTotal = C.digitalMinTotal ?? 0
    if (total < minTotal) {
      lines.push({ key: 'min_order', label: 'Хамгийн бага захиалга', detail: `Дижитал захиалга багадаа ${minTotal.toLocaleString()}₮`, amount: minTotal - total })
      total = minTotal
    }
    const grouped = buildGroupedLines(lines)

    return {
      method: 'digital',
      signatures: rawSignatures,
      pagesPerSig,
      sizeMultiplier: multiplier,
      effectiveSignatures,
      sheetsNeeded,
      lines,
      grouped,
      subtotal,
      total,
      unitPrice: Math.round(total / quantity),
      warnings,
      factoryPrice,
      profit: total - Math.round(factoryPrice * (1 - (C.partnerRebatePercent || 0))),
    }
  }
}

/** Нугалаа: тайрсан ширхэг бүрийг нугална — ширхэг × үнэ, захиалгад багадаа foldingMin (офсет, дижитал ижил) */
function foldLine(quantity: number, paperSize: string, C: PricingConstants): LineItem {
  const per = C.foldingPrices[paperSize] ?? C.foldingPrices['A4'] ?? 40
  const min = C.foldingMin ?? 0
  const amount = Math.max(min, quantity * per)
  return { key: 'folding', label: 'Нугалаа', detail: `${quantity.toLocaleString()} ш × ${per}₮${min ? ` (багадаа ${min.toLocaleString()}₮)` : ''}`, amount }
}

// ─── Build grouped lines for customer view (hides cost details) ──────────

const PRINT_KEYS = ['plates', 'press', 'paper', 'print', 'cover_plates', 'cover_press', 'cover_paper', 'cover_print', 'setup', 'cut', 'min_order', 'floor']
const POSTPRESS_KEYS = ['folding', 'uv', 'die', 'emboss']
const BINDING_KEYS = ['binding']

function buildGroupedLines(lines: LineItem[]): GroupedLine[] {
  const grouped: GroupedLine[] = []

  const printTotal = lines.filter(l => PRINT_KEYS.includes(l.key)).reduce((s, l) => s + l.amount, 0)
  if (printTotal > 0) {
    grouped.push({ key: 'printing', label: 'Үндсэн хэвлэлт', amount: printTotal })
  }

  const postTotal = lines.filter(l => POSTPRESS_KEYS.includes(l.key)).reduce((s, l) => s + l.amount, 0)
  if (postTotal > 0) {
    grouped.push({ key: 'postpress', label: 'Нэмэлт ажилбарууд', amount: postTotal })
  }

  const bindTotal = lines.filter(l => BINDING_KEYS.includes(l.key)).reduce((s, l) => s + l.amount, 0)
  if (bindTotal > 0) {
    grouped.push({ key: 'binding', label: 'Хавтаслалт', amount: bindTotal })
  }

  // Ашгийг grouped view-д нуух — нийт дүнд шингэсэн байна
  // Хэрэглэгчид зөвхөн хэвлэл, нэмэлт, хавтаслалт харагдана

  return grouped
}

// ─── Нэмэлт: хэмжээ, тохиргоо, хоёр аргын харьцуулалт ───────────────

/** Стандарт бус хэмжээ: A3 (420×297 мм) талбайтай харьцуулсан коэффициент */
export function customMultiplier(w?: number, h?: number) {
  const area = Math.max(1, Number(w) || 0) * Math.max(1, Number(h) || 0)
  return Math.max(0.25, Math.round((area / (420 * 297)) * 100) / 100)
}

/** Хадгалсан (хэсэгчилсэн) тохиргоог анхдагчтай нийлүүлнэ — дутуу талбар анхдагчаараа */
export function mergeConstants(c?: Partial<PricingConstants> | null): PricingConstants {
  const d = DEFAULT_CONSTANTS
  if (!c || typeof c !== 'object') return d
  const out = { ...d } as Record<string, unknown>
  for (const k of Object.keys(d) as Array<keyof PricingConstants>) {
    const v = (c as Record<string, unknown>)[k]
    const dv = d[k] as unknown
    if (v == null) continue
    if (typeof dv === 'number') { if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v; continue }
    if (Array.isArray(dv)) { if (Array.isArray(v) && v.length) out[k] = v; continue }
    // Объект тохиргоог анхдагчтай нийлүүлнэ (шинэ хэмжээ, түлхүүр нэмэгдэхэд хуучин хадгалалт тэднийг устгахгүй)
    if (typeof v === 'object' && Object.keys(v as object).length) out[k] = { ...(dv as object), ...(v as object) }
  }
  return out as unknown as PricingConstants
}

/** Сагс, захиалгын нийт дүн (НӨАТ орсон): 10,000₮-өөс дээш 100₮, доош 10₮ хүртэл бөөрөнхийлнө */
export const printRound = (x: number) => (x >= 10000 ? Math.round(x / 100) * 100 : Math.round(x / 10) * 10)

export type PrintQuote = { digital: CalcResult; offset: CalcResult; recommended: 'digital' | 'offset'; offsetOk: boolean }

/** Машинаар гарах A3 хуудас (хэмжээний коэффициенттэй) */
export function pressSheets(i: Pick<CalcInput, 'quantity' | 'totalPages' | 'paperSize' | 'customW' | 'customH'>, C: PricingConstants) {
  const custom = i.paperSize === 'custom'
  const pps = custom ? 2 : (C.pagesPerSignature[i.paperSize] || 4)
  const mult = custom ? customMultiplier(i.customW, i.customH) : (C.sizeMultiplier?.[i.paperSize] || 1)
  const pages = Math.max(1, Math.round(Number(i.totalPages) || 1))
  return Math.ceil(Math.max(1, Math.round(Number(i.quantity) || 1)) * (pages === 1 ? 2 : pages) / pps) * mult
}

/**
 * Офсет хийх эсэх: 100 ширхэг хүртэл зөвхөн дижитал; түүнээс дээш ч гэсэн машинаар гарах
 * A3 хуудас offsetMinSheets-ээс цөөн бол (жишээ нь A6, A5 флаерын бага тираж) офсет хийхгүй — дижиталаар.
 */
export function offsetAllowed(i: Pick<CalcInput, 'quantity' | 'totalPages' | 'paperSize' | 'customW' | 'customH'>, C: PricingConstants) {
  return Math.round(Number(i.quantity) || 0) >= (C.offsetMinQty || 0) && pressSheets(i, C) >= (C.offsetMinSheets || 0)
}

/** Тухайн тоонд хийх боломжтой хамгийн хямд аргын дүн (доод хязгааргүй) */
function rawBest(input: CalcInput, C: PricingConstants) {
  const d = calculate({ ...input, method: 'digital' }, C).total
  return offsetAllowed(input, C) ? Math.min(d, calculate({ ...input, method: 'offset' }, C).total) : d
}

/**
 * Үнийн шатлал солигдох цэгүүд (арга, ашгийн хувь, дижитал хөнгөлөлт, офсетын хуудасны босго).
 * Тэдгээрийн хооронд дүн тоогоор өсдөг тул цэг бүрийн өмнөх тооны үнэ нь их тоонд доод хязгаар болно.
 */
function breakpoints(input: CalcInput, C: PricingConstants): number[] {
  const q = Math.max(1, Math.round(Number(input.quantity) || 1))
  const pages = Math.max(1, Math.round(Number(input.totalPages) || 1))
  const b = new Set<number>()
  b.add((C.offsetMinQty || 0) - 1)
  for (const t of C.marginTiers || []) b.add(t.minQty - 1)
  for (const t of C.digitalTiers || []) b.add(Math.ceil(t.minPages / pages) - 1)
  for (const t of C.uvTiers || []) b.add(t.min - 1)
  // Офсетын хуудасны босгыг давах хамгийн бага тоо
  if (C.offsetMinSheets > 0 && pressSheets(input, C) >= C.offsetMinSheets) {
    let lo = 1, hi = q
    while (lo < hi) { const m = (lo + hi) >> 1; if (pressSheets({ ...input, quantity: m }, C) >= C.offsetMinSheets) hi = m; else lo = m + 1 }
    b.add(lo - 1)
  }
  return [...b].filter((n) => n >= 1 && n < q)
}

/** Их тоо хэзээ ч бага тооноос хямд гарахгүй: шатлал солигдох цэг бүрийн өмнөх үнийг доод хязгаар болгоно */
export function printFloor(input: CalcInput, C: PricingConstants) {
  let floor = 0
  for (const n of breakpoints(input, C)) floor = Math.max(floor, rawBest({ ...input, quantity: n }, C))
  return floor
}

function withFloor(r: CalcResult, floor: number, quantity: number): CalcResult {
  if (r.total >= floor) return r
  const add = Math.round(floor - r.total)
  return {
    ...r,
    lines: [...r.lines, { key: 'floor', label: 'Бага тооны үнийн доод хязгаар', detail: 'Их тоо бага тооноос хямд гарахгүй', amount: add }],
    total: r.total + add,
    unitPrice: Math.round((r.total + add) / quantity),
    profit: r.profit + add,
  }
}

/** Нэг тохиргоогоор дижитал, офсет хоёуланг нь бодож, хийх боломжтой хамгийн хямдыг нь санал болгоно */
export function quoteBoth(input: CalcInput, C: PricingConstants): PrintQuote {
  const floor = printFloor(input, C)
  const q = Math.max(1, Math.round(Number(input.quantity) || 1))
  const digital = withFloor(calculate({ ...input, method: 'digital' }, C), floor, q)
  const offset = withFloor(calculate({ ...input, method: 'offset' }, C), floor, q)
  const offsetOk = offsetAllowed(input, C)
  return { digital, offset, offsetOk, recommended: offsetOk && offset.total < digital.total ? 'offset' : 'digital' }
}

/** Сагс, сервер: сонгосон аргаар (өгөөгүй бол санал болгосноор), доод хязгаартай эцсийн дүн */
export function printPrice(input: CalcInput, C: PricingConstants): CalcResult {
  const q = quoteBoth(input, C)
  const m = input.method === 'offset' && q.offsetOk ? 'offset' : input.method === 'digital' ? 'digital' : q.recommended
  return q[m]
}

/** Хэрэглэгчийн сонголтыг (хөтөч эсвэл сагснаас ирсэн) зөвшөөрөгдөх утгад шахна — сервер, хөтөч ижил */
export function sanitizePrintInput(raw: Partial<CalcInput> | null | undefined, C: PricingConstants): CalcInput {
  const r = (raw || {}) as Partial<CalcInput>
  const int = (v: unknown, min: number, max: number, d: number) => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
  }
  const gsms = C.paperPrices.map((p) => p.gsm)
  const gsm = (v: unknown, d: number) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? paperOf(C, n).gsm : paperOf(C, d).gsm }
  const fin = (v: unknown, g: number): PaperFinish | undefined => (isArt(C, g) ? (v === 'matte' ? 'matte' : 'gloss') : undefined)
  const size = r.paperSize === 'custom' || (typeof r.paperSize === 'string' && r.paperSize in C.pagesPerSignature) ? r.paperSize : 'A4'
  const color = (v: unknown) => (v === 'bw' ? 'bw' : 'color') as 'color' | 'bw'
  const out: CalcInput = {
    quantity: int(r.quantity, 1, 100000, 1),
    totalPages: int(r.totalPages, 1, 2000, 1),
    paperSize: size as string,
    paperGsm: gsm(r.paperGsm, 80),
    colorMode: color(r.colorMode),
    folding: !!r.folding,
    uvCoating: !!r.uvCoating,
    dieCutting: !!r.dieCutting,
    embossing: !!r.embossing,
    bindingType: typeof r.bindingType === 'string' && r.bindingType in C.bindingPrices ? r.bindingType : '',
    hasCover: !!r.hasCover,
    coverGsm: gsm(r.coverGsm, 250),
    coverColorMode: color(r.coverColorMode),
    method: r.method === 'digital' ? 'digital' : r.method === 'offset' ? 'offset' : undefined,
    customW: size === 'custom' ? int(r.customW, 50, 1200, 210) : undefined,
    customH: size === 'custom' ? int(r.customH, 50, 1200, 297) : undefined,
  }
  // Хэт жижиг ажилд офсет хийхгүй — сагснаас ирсэн «офсет» сонголтыг дижитал болгоно
  if (out.method === 'offset' && !offsetAllowed(out, C)) out.method = 'digital'
  const o = printCompat(out, gsms)
  o.paperFinish = fin(r.paperFinish, o.paperGsm)
  o.coverFinish = o.hasCover ? fin(r.coverFinish, o.coverGsm) : undefined
  if (!o.paperFinish) delete o.paperFinish
  if (!o.coverFinish) delete o.coverFinish
  return o
}

/**
 * Үйлдвэрлэлд хийгдэхгүй хослолыг засна (UI, сервер хоёуланд):
 * - Наалт/хавтаслалттай номын дотор цаас 170 г-аас зузаан байж болохгүй (спираль — календарь — үл хамаарна)
 * - Хавтас дотор цааснаас нимгэн байж болохгүй
 * - UV лак ≥150 г, эмбосс ≥200 г гадаргуу дээр; тигел хавтасгүй хуудсанд ≥150 г
 */
/** Цаасны төрөл: офсет (бүрэлтгүй) эсвэл арт (бүрэлттэй — гялгар, матт) */
export type PaperFinish = 'gloss' | 'matte'
export const FINISH_LABEL: Record<PaperFinish, string> = { gloss: 'гялгар', matte: 'матт' }
/** Жингээр цаас олно; жагсаалтад байхгүй жин (хуучин 120, 150 г) хамгийн ойрын цаас руу шилжинэ */
export function paperOf(C: PricingConstants, gsm: number) {
  const list = C.paperPrices
  return list.find((p) => p.gsm === gsm) || [...list].sort((a, b) => Math.abs(a.gsm - gsm) - Math.abs(b.gsm - gsm))[0]
}
export const isArt = (C: PricingConstants, gsm: number) => {
  const p = paperOf(C, gsm)
  return p?.kind ? p.kind === 'art' : p ? p.gsm > 100 : false
}
/** Хэрэглэгч, үйлдвэрт харагдах цаасны нэр: «Арт 128 гр, гялгар» */
export function paperName(C: PricingConstants, gsm: number, finish?: PaperFinish) {
  const p = paperOf(C, gsm)
  if (!p) return `${gsm} гр`
  const base = p.label.replace(/\s*\(.*\)\s*$/, '')
  return isArt(C, gsm) && finish ? `${base}, ${FINISH_LABEL[finish]}` : p.label
}

export const PRINT_RULES = { innerMaxGsm: 170, uvMinGsm: 150, embossMinGsm: 200, dieCutMinGsm: 150 }
export function printCompat(i: CalcInput, gsms?: number[]): CalcInput {
  const o = { ...i }
  if (o.bindingType && o.bindingType !== 'Спираль' && o.paperGsm > PRINT_RULES.innerMaxGsm) {
    const ok = (gsms || [o.paperGsm]).filter((g) => g <= PRINT_RULES.innerMaxGsm)
    o.paperGsm = ok.length ? Math.max(...ok) : PRINT_RULES.innerMaxGsm
  }
  if (o.hasCover && o.coverGsm < o.paperGsm) o.coverGsm = o.paperGsm
  const surface = o.hasCover ? o.coverGsm : o.paperGsm
  if (surface < PRINT_RULES.uvMinGsm) o.uvCoating = false
  if (surface < PRINT_RULES.embossMinGsm) o.embossing = false
  if (!o.hasCover && o.paperGsm < PRINT_RULES.dieCutMinGsm) o.dieCutting = false
  return o
}

/** Хамгийн бага захиалга: хуудсан хэвлэл (флаер, брошур) 50, олон нүүртэй (ном, каталог) 20 ширхэг */
export function printMinQty(i: Pick<CalcInput, 'bindingType' | 'totalPages'>, override?: number): number {
  if (override && override > 0) return override
  return i.bindingType || i.totalPages > 4 ? 20 : 50
}

/** Бидний ашгийн хувь тоо ширхгээр (их тиражид бага), хамгийн багадаа marginPercent */
export function marginFor(quantity: number, C: PricingConstants) {
  const t = [...(C.marginTiers || [])].sort((a, b) => a.minQty - b.minQty).filter((x) => quantity >= x.minQty).pop()
  return Math.max(C.marginPercent || 0, t ? t.percent : C.marginPercent || 0)
}
