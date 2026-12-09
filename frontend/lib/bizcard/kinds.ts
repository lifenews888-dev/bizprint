/**
 * Нэрийн хуудасны хэмжээтэй (90×55 мм) бүх төрлийн карт, мөн урилга (A6, A5, DL…) — нэг засварлагч, нэг хэвлэлийн урсгал.
 * Төрөл бүр өөрийн талбар, эхлэлийн загвартай. Загварын код: ST-… (нэрийн хуудас), GF-… (бэлгийн) гэх мэт.
 */
import type { CardData, FieldKey } from './design'

export type CardKind = {
  id: string
  name: string
  /** галерейн карт дээрх товч тайлбар */
  hint: string
  /** хэрэглээний жишээ */
  uses: string
  emoji: string
  /** загварын кодын угтвар */
  prefix: string
  /** «Мөр нэмэх»-д санал болгох талбарууд */
  fields: FieldKey[]
  /** жишээ мэдээлэл — галерейд харуулж, шинэ загвар эхлэхэд бөглөнө */
  sample: CardData
}

const BASE: FieldKey[] = ['name', 'title', 'company', 'slogan', 'phone', 'phone2', 'email', 'web', 'address', 'extra']

export const CARD_KINDS: CardKind[] = [
  { id: 'business', name: 'Нэрийн хуудас', hint: 'Нэр, албан тушаал, холбоо барих', uses: 'Ажилтан, менежер, хувиараа эрхлэгч', emoji: '🪪', prefix: 'ST', fields: BASE, sample: {} },
  { id: 'gift', name: 'Бэлгийн карт', hint: 'Дүн, дугаар, хүчинтэй хугацаа', uses: 'Салон, ресторан, дэлгүүр, спа', emoji: '🎁', prefix: 'GF', fields: ['company', 'amount', 'serial', 'valid', 'terms', 'phone', 'web', 'address'], sample: { company: 'Сарана гоо сайхан', amount: '100,000₮', serial: '№ 000123', valid: '2027.12.31 хүртэл', terms: 'Бэлэн мөнгөөр солигдохгүй. Нэг удаа ашиглана.' } },
  { id: 'loyalty', name: 'Урамшууллын (тамганы) карт', hint: 'Тамга цуглуулж шагнал авна', uses: 'Кофе шоп, хоолны газар, угаалга', emoji: '☕', prefix: 'LY', fields: ['company', 'slogan', 'offer', 'phone', 'web', 'address', 'hours'], sample: { company: 'Номин кофе', slogan: 'Өдөр бүр шинэхэн', offer: '10 дахь кофе үнэгүй', hours: 'Өдөр бүр 08:00–22:00' } },
  { id: 'discount', name: 'Хөнгөлөлтийн, гишүүнчлэлийн карт', hint: 'Хувь, картын дугаар, VIP', uses: 'Фитнес, эмийн сан, клиник, дэлгүүр', emoji: '💳', prefix: 'DC', fields: ['company', 'offer', 'name', 'serial', 'valid', 'terms', 'phone', 'web'], sample: { company: 'FitLife фитнес', offer: '10%', serial: '№ 2026-0458', valid: '2027.12.31 хүртэл', terms: 'Бүх үйлчилгээнд хамаарна' } },
  { id: 'appointment', name: 'Цаг товлох карт', hint: 'Дараагийн уулзалтын огноо, цаг', uses: 'Шүдний эмнэлэг, үсчин, засварын газар', emoji: '📅', prefix: 'AP', fields: ['company', 'phone', 'address', 'hours', 'web', 'message'], sample: { company: 'Инээмсэглэл шүдний эмнэлэг', hours: 'Даваа–Бямба 09:00–19:00', message: 'Цагаа өөрчлөх бол нэг өдрийн өмнө мэдэгдэнэ үү' } },
  { id: 'promo', name: 'Танилцуулга, тараах карт', hint: 'Үйлчилгээ, санал, QR — тараахад', uses: 'Шинэ нээлт, урамшуулал, үзэсгэлэн', emoji: '📣', prefix: 'PR', fields: ['company', 'slogan', 'services', 'offer', 'hours', 'phone', 'web', 'address'], sample: { company: 'Сарана гоо сайхан', slogan: 'Шинээр нээгдлээ!', services: 'Үс засалт · Будаг · Маникюр · Арьс арчилгаа', offer: 'Нээлтийн 20% хөнгөлөлт', hours: 'Өдөр бүр 10:00–20:00' } },
  { id: 'invitation', name: 'Урилга', hint: 'Цаасан урилга + QR цахим урилга', uses: 'Хурим, ой, төрсөн өдөр, нээлт, хурал', emoji: '💌', prefix: 'IV', fields: ['guest', 'event', 'host', 'message', 'date', 'time', 'venue', 'rsvp', 'phone'], sample: { guest: 'Эрхэм хүндэт зочин танаа', event: 'Хуримын ёслол', host: 'Тэмүүжин & Анужин', message: 'Бидний амьдралын хамгийн аз жаргалтай өдрийг хамтдаа тэмдэглэхийг урьж байна', date: '2027.06.12, Бямба гараг', time: '17:00 цагаас', venue: 'Шангри-Ла зочид буудал, Их танхим', rsvp: 'Ирэх эсэхээ QR уншуулж мэдэгдээрэй' } },
  { id: 'thanks', name: 'Талархлын карт', hint: 'Захиалгад хавсаргах баярлалаа', uses: 'Онлайн дэлгүүр, гар урлал, кафе', emoji: '💌', prefix: 'TY', fields: ['company', 'message', 'offer', 'web', 'phone'], sample: { company: 'Хүслэн гар урлал', message: 'Биднийг сонгосонд баярлалаа!', offer: 'Дараагийн захиалгад 10% · КОД: THANKS10' } },
]

export const kindOf = (code?: string | null, kind?: string | null): CardKind =>
  CARD_KINDS.find((k) => k.id === kind) || CARD_KINDS.find((k) => code?.startsWith(k.prefix + '-')) || CARD_KINDS[0]
