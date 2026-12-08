/**
 * Хэвлэлийн хамтрагч, нийлүүлэгчдийн сан (зөвхөн админд).
 * Хадгалалт: /settings түлхүүр `partners_directory` (JSON). Анхны өгөгдөл доорх SEED.
 * Холбоо барих мэдээллийг зөвхөн тухайн байгууллагын өөрийн сайт, хуудас, нээлттэй жагсаалтаас авсан — `source` талбарт эх сурвалж бий.
 */

export const SERVICES = {
  offset: 'Офсет хэвлэл',
  digital: 'Дижитал хэвлэл',
  books: 'Ном, сэтгүүл',
  newspaper: 'Сонин',
  folding: 'Нугалаа',
  cutting: 'Огтлолт, цоолтуур',
  diecut: 'Тигел (хэлбэрээр зүсэх)',
  uv: 'UV лак',
  foil: 'Алтан, мөнгөн хэвлэл (фольга)',
  emboss: 'Эмбосс, дебосс',
  lamination: 'Ламинат, наалт',
  binding: 'Хавтаслалт (наалт, оёдол)',
  hardcover: 'Хатуу хавтас',
  packaging: 'Хайрцаг, сав баглаа боодол',
  labels: 'Шошго, стикер',
  secure: 'Үнэт цаас',
  paper: 'Цаас нийлүүлэлт',
  association: 'Салбарын холбоо',
} as const
export type Service = keyof typeof SERVICES

export const STATUS = {
  new: ['Судлагдсан', 'bg-gray-100 text-gray-700'],
  incomplete: ['Мэдээлэл дутуу', 'bg-amber-50 text-amber-700'],
  letter_sent: ['Албан бичиг явуулсан', 'bg-sky-100 text-sky-800'],
  replied: ['Хариу ирсэн', 'bg-violet-100 text-violet-800'],
  quoted: ['Үнэ авсан', 'bg-emerald-100 text-emerald-800'],
  partner: ['Гэрээт түнш', 'bg-[#D9531F]/10 text-[#B8431A]'],
  declined: ['Татгалзсан', 'bg-red-50 text-red-700'],
} as const
export type Status = keyof typeof STATUS

export type Partner = {
  id: string
  name: string
  services: Service[]
  phones?: string[]
  email?: string
  website?: string
  facebook?: string
  address?: string
  about?: string
  /** Мэдээллийг хаанаас авсан */
  source?: string
  status: Status
  /** Албан бичиг явуулсан, хариу авсан огноо г.м. */
  log?: { at: string; text: string }[]
  /** Үнэ, нөхцөлийн тэмдэглэл */
  note?: string
}

/** Бүтээгдэхүүн бүрт ямар хамтрагч хэрэгтэй (админ дахь бүтээгдэхүүний дэргэдэх холбоос) */
export const PRODUCT_SERVICES: Record<string, Service[]> = {
  book: ['offset', 'books', 'binding', 'hardcover', 'paper'],
  magazine: ['offset', 'books', 'binding', 'uv', 'paper'],
  'catalog-print': ['offset', 'books', 'binding', 'uv', 'paper'],
  booklet: ['offset', 'books', 'binding', 'paper'],
  brochure: ['offset', 'folding', 'uv', 'lamination', 'paper'],
  flyer: ['offset', 'digital', 'cutting', 'paper'],
  'paper-poster': ['offset', 'digital', 'paper'],
  folder: ['offset', 'diecut', 'uv', 'lamination', 'foil'],
  letterhead: ['offset', 'digital', 'paper'],
  calendar: ['offset', 'binding', 'cutting', 'paper'],
  bizcard: ['offset', 'digital', 'foil', 'emboss', 'uv', 'cutting'],
  menu: ['offset', 'digital', 'lamination', 'binding'],
  sticker: ['labels', 'diecut'],
  'paper-bag': ['packaging', 'diecut'],
  invitation: ['offset', 'digital', 'foil', 'emboss', 'folding', 'diecut'],
  'greeting-card': ['offset', 'digital', 'foil', 'emboss', 'folding'],
  notepad: ['offset', 'binding', 'paper'],
  planner: ['offset', 'binding', 'hardcover', 'foil', 'paper'],
  workbook: ['offset', 'books', 'binding', 'paper'],
  textbook: ['offset', 'books', 'binding', 'paper'],
  'school-notebook': ['offset', 'binding', 'paper'],
  cutout: ['diecut', 'cutting', 'digital'],
  postcard: ['offset', 'digital', 'cutting'],
  'rack-card': ['offset', 'digital', 'cutting'],
  'door-hanger': ['offset', 'diecut'],
  'table-tent': ['offset', 'digital', 'folding'],
  ticket: ['offset', 'digital', 'cutting', 'secure'],
  placemat: ['offset', 'digital'],
  'die-cut-stickers': ['labels', 'diecut'],
  'fridge-magnet': ['labels', 'diecut'],
  'car-magnet': ['labels', 'cutting'],
  bighead: ['diecut', 'cutting', 'digital'],
}

export const mapsLink = (name: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} Улаанбаатар`)}`

export const SEED: Partner[] = [
  {
    id: 'soyombo', name: 'Соёмбо Принтинг ХХК', status: 'new',
    services: ['offset', 'books', 'newspaper', 'folding', 'cutting', 'binding', 'hardcover', 'lamination', 'foil', 'emboss', 'uv', 'packaging', 'secure'],
    phones: ['11-325052', '9918-1421', '9556-9646', '9956-9646'], email: 'info@soyomboprinting.com',
    website: 'https://soyombomedia.com', facebook: 'https://www.facebook.com/SoyomboPrinting',
    address: 'Захиалга: ЧД 3-р хороо, «Хүрээ» хотхон-23. Үйлдвэр: БГД 22-р хороо, Өргөөгийн гудамж 38',
    about: 'B1 хүртэл 5+5 өнгийн офсет. Автомат нугалаа, огтлолт, цоолтуур, оёдол ба наалтан хавтаслалт, наалт, фольга, эмбосс, хэсэгчилсэн/бүтэн UV лак, савлагаа.',
    source: 'https://soyombomedia.com',
  },
  {
    id: 'mgldesign', name: 'MGL Design ХХК', status: 'new',
    services: ['offset', 'books', 'diecut', 'foil', 'emboss', 'uv', 'packaging'],
    phones: ['7555-7575'], email: 'sales@mgldesign.mn', website: 'https://mgldesign.mn', facebook: 'https://www.facebook.com/MGLDesignllc/',
    address: 'ХУД 2-р хороо, Монгол Нэхмэл ХК-ийн байр',
    about: 'Heidelberg 5 өнгийн машин, Horizon автомат дараах шугам. CTP, тигел, фольга, эмбосс/дебосс, лак, лазер зүсэлт, хайрцаг, цаасан уут.',
    source: 'https://mgldesign.mn',
  },
  {
    id: 'munkhiin-useg', name: 'Мөнхийн Үсэг ХХК', status: 'incomplete',
    services: ['offset', 'books', 'uv', 'binding'],
    website: 'https://munkhiin-useg.mn',
    about: '1991 оноос, 290 гаруй ажилтантай. 5, 6 өнгийн лак, Panobook (дэлгэгддэг альбом). Утас, имэйлийг сайтаас нь шалгаж нөхөх.',
    source: 'https://munkhiin-useg.mn/?p=915',
  },
  {
    id: 'bci', name: 'Би Си Ай ХХК (Best Color International)', status: 'new',
    services: ['offset', 'books'],
    phones: ['11-319032'], email: 'bci@bci.mn', website: 'https://bci.mn',
    facebook: 'https://www.facebook.com/p/BCI-%D1%85%D1%8D%D0%B2%D0%BB%D1%8D%D0%BB%D0%B8%D0%B9%D0%BD-%D0%BA%D0%BE%D0%BC%D0%BF%D0%B0%D0%BD%D0%B8-100064154104627/',
    address: 'СБД 1-р хороо, Жамъян Гүний гудамж 16/1, Би Си Ай компанийн байр',
    about: 'Ном, сэтгүүл, брошур.', source: 'https://huree.mn (офсет хэвлэлийн жагсаалт), BCI Facebook хуудас',
  },
  {
    id: 'interpress', name: 'Интерпресс ХХК', status: 'new',
    services: ['offset', 'books', 'secure'],
    phones: ['7711-2616'], address: 'СБД, Жамъян Гүний гудамж-5, «СиТиПи» байр',
    about: 'Офсет, гүнзгий, өндөр, шигшүүр хэвлэл. Нэрийн хуудас, бланк, батламж, урилга, каталог, ном, сугалаа, календарь.',
    source: 'https://huree.mn (офсет хэвлэлийн жагсаалт)',
  },
  {
    id: 'printhouse', name: 'Принт Хаус ХХК', status: 'new',
    services: ['offset', 'books'],
    phones: ['9917-0049'], address: 'ЧД, Баруун 4 зам, Ренталон байр 119 тоот',
    about: 'Ном, сэтгүүл, урилга, календарь, меню, сурталчилгааны хэвлэл.', source: 'https://huree.mn (офсет хэвлэлийн жагсаалт)',
  },
  {
    id: 'sogos', name: 'Согос ХХК', status: 'new',
    services: ['offset', 'digital', 'books', 'newspaper', 'packaging', 'labels'],
    phones: ['9562-2956'],
    about: 'Heidelberg офсет ба дижитал. Ном, сонин, сэтгүүл, каталог, хайрцаг, шошго, календарь. УБ дотор хүргэлттэй.', source: 'https://huree.mn (офсет хэвлэлийн жагсаалт)',
  },
  {
    id: 'nomkhur', name: 'Номхур ХХК', status: 'new',
    services: ['offset', 'secure', 'packaging'],
    phones: ['9911-0854', '9901-0854', '9999-2755'], address: 'СБД 7-р хороо',
    about: 'Sakurai офсет, үнэт цаас, хуванцар савлагаа.', source: 'https://huree.mn (офсет хэвлэлийн жагсаалт)',
  },
  {
    id: 'magic-color', name: 'Magic Color Print', status: 'new',
    services: ['offset', 'books', 'labels'],
    phones: ['7730-1532'], email: 'mcolors107@gmail.com', address: 'Монгол 3-ын автобусны буудал, Алтанбэрсийн хойно',
    about: 'Ном, сэтгүүл, брошур, шошго, стикер.', source: 'https://huree.mn (офсет хэвлэлийн жагсаалт)',
  },
  {
    id: 'mpa', name: 'Монголын хэвлэлийн үйлдвэрүүдийн холбоо', status: 'new',
    services: ['association'],
    phones: ['9917-7436'], email: 'mgl.printing.associatio@gmail.com',
    address: 'СБД 6-р хороо, Бага тойруу 24-1, Монреимпексийн байр 207',
    about: '2005 онд байгуулагдсан, 40 гаруй гишүүн үйлдвэртэй. Гишүүдийн жагсаалтыг эндээс авах боломжтой. Имэйл эх сурвалж дээр ингэж бичигдсэн — илгээхийн өмнө шалгах.',
    source: 'https://www.trademongolia.mn/mc/organisation/400001402',
  },
  {
    id: 'udam-soyol', name: 'Удам Соёл хэвлэлийн компани', status: 'incomplete',
    services: ['offset'], facebook: 'https://www.facebook.com/UdamSoyol/',
    about: 'Хэвлэлийн үйлдвэрлэл, үйлчилгээ, худалдаа.', source: 'https://www.facebook.com/UdamSoyol/',
  },
  // Газрын зургаас олдсон — холбоо барих мэдээллийг тухайн байгууллагын хуудаснаас нөхөх
  ...([
    ['ubprint', 'Улаанбаатар Принт ХХК', ['offset', 'paper']],
    ['admon', 'Адмон Принт', ['offset', 'books']],
    ['mungun-ganzai', 'Мөнгөн Ганзай хэвлэлийн компани', ['digital', 'offset']],
    ['colorita', 'Колорита ХХК', ['digital']],
    ['promotion-print', 'Промошн Принт', ['digital', 'offset']],
    ['ppm', 'PPM', ['offset']],
    ['nomunprint', 'Номун Принт ХХК', ['offset']],
    ['global-print', 'Глобал Принт Монголиа', ['digital']],
    ['monsudar', 'Монсудар хэвлэлийн компани', ['books']],
    ['naiman-od', 'Найман-Од хэвлэх үйлдвэр', ['offset']],
    ['nemekh-orgil', 'Нэмэх Оргил ХХК', ['offset']],
    ['finpak', 'Финпак ХХК', ['paper']],
    ['monpak', 'МонПак (цаасан хайрцаг)', ['packaging']],
    ['gofro', 'Гофро ХХК (цаасан хайрцаг)', ['packaging']],
    ['ecopak', 'Эко Пак Монгол ХХК', ['packaging']],
  ] as [string, string, Service[]][]).map(([id, name, services]): Partner => ({ id, name, services, status: 'incomplete', website: undefined, source: mapsLink(name) })),
]

/** Хадгалсан жагсаалтад шинэ SEED мөрүүдийг нэмнэ (хэрэглэгчийн засварыг дарахгүй) */
export function mergeSeed(saved: Partner[] | null | undefined): Partner[] {
  const list = Array.isArray(saved) ? saved.filter((p) => p && p.id && p.name) : []
  const have = new Set(list.map((p) => p.id))
  return [...list, ...SEED.filter((p) => !have.has(p.id))]
}

export const ORG = {
  name: 'Юү Эм Би Верто ХХК (BizPrint.mn)',
  phone: '7200-0444',
  email: 'info@bizprint.mn',
  address: 'Чингэлтэй дүүрэг, 6-р хороо, Лааганы гудамж, Логос Төв 7 давхар, 701 тоот',
  web: 'https://bizprint.mn',
}

/** Хамтран ажиллах албан бичиг (засах боломжтой ноорог) */
export function partnershipLetter(p: Pick<Partner, 'name' | 'services'>, focus?: Service[]) {
  const svc = (focus?.length ? focus : p.services).filter((s) => s !== 'association').map((s) => SERVICES[s].toLowerCase())
  const today = new Date()
  const date = `${today.getFullYear()} оны ${today.getMonth() + 1} дүгээр сарын ${today.getDate()}`
  const subject = `Хамтран ажиллах санал — ${ORG.name}`
  const body = [
    `${p.name}-ийн удирдлагад`,
    '',
    `${date}`,
    '',
    `Хүндэт хамт олон оо,`,
    '',
    `${ORG.name} нь хэвлэлийн захиалгыг онлайнаар хүлээн авч, эх бэлтгэл, үнийн санал, хүргэлтийг нэг дор зохион байгуулдаг платформ юм. Бид захиалгаа найдвартай үйлдвэр, мэргэжлийн байгууллагуудтай хамтран гүйцэтгэдэг.`,
    '',
    `Танай байгууллагатай ${svc.length ? svc.join(', ') : 'хэвлэлийн үйлчилгээ'}-ний чиглэлээр байнгын хамтран ажиллах хүсэлтэй байгаагаа илэрхийлье.`,
    '',
    'Хамтын ажиллагааны эхний алхамд дараах мэдээллийг ирүүлэхийг хүсье:',
    '1. Үйлчилгээний үнийн жагсаалт (тоо ширхгийн шатлал, цаас, хэмжээгээр);',
    '2. Гүйцэтгэх хугацаа, сарын хүчин чадал;',
    '3. Түнш байгууллагад олгох хөнгөлөлт, төлбөрийн нөхцөл;',
    '4. Файл хүлээн авах техникийн шаардлага.',
    '',
    'Манай талаас: захиалгыг хэвлэлд бэлэн PDF-ээр, тодорхой техникийн даалгавартай дамжуулж, тооцоог гэрээний дагуу хугацаанд нь хийнэ.',
    '',
    `Хариу болон үнийн саналаа ${ORG.email} хаягаар эсвэл ${ORG.phone} утсаар ирүүлнэ үү. Уулзаж танилцахад бэлэн байна.`,
    '',
    'Хүндэтгэсэн,',
    `${ORG.name}`,
    `Хаяг: ${ORG.address}`,
    `Утас: ${ORG.phone} · ${ORG.email} · ${ORG.web}`,
  ].join('\n')
  return { subject, body }
}

export const mailto = (to: string[], subject: string, body: string, bcc = false) =>
  `mailto:${bcc ? '' : to.join(',')}?${bcc ? `bcc=${encodeURIComponent(to.join(','))}&` : ''}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
