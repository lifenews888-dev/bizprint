/**
 * Каталог, номын зургийг AI-аар таних (сонголтоор, зураг бүрт нэг удаа):
 *   ямар зураг (хөрөг, бүлэг хүн, барилга, байгаль, баримт, бараа…), хэдэн хүн, ойролцоо он,
 *   зурган дээрх бичиг (хуучин зургийн ар тал, шошго — OCR), монгол тайлбарын санал,
 *   номын аль хэсэгт хамаарах санал. Хөтөч 768px хүртэл жижигрүүлж илгээдэг тул хямд.
 */
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common'
import Anthropic from '@anthropic-ai/sdk'

export const VISION_KINDS = ['portrait', 'group', 'building', 'landscape', 'event', 'document', 'product', 'other'] as const
export interface VisionResult { kind: string; people: number; era: string; text: string; caption: string; entry: string; confidence: number }

let client: Anthropic | null = null
const model = () => process.env.CATALOG_VISION_MODEL || 'claude-haiku-4-5'

/** Хариунаас JSON-ыг цэвэрлэж авна */
export function parseVision(raw: string, ids: string[]): VisionResult {
  const m = /\{[\s\S]*\}/.exec(raw || '')
  let j: any = {}
  try { j = m ? JSON.parse(m[0]) : {} } catch { j = {} }
  const s = (v: any, n: number) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n)
  return {
    kind: (VISION_KINDS as readonly string[]).includes(j.kind) ? j.kind : 'other',
    people: Math.max(0, Math.min(200, Math.round(Number(j.people) || 0))),
    era: /^(1[89]\d0|20[0-2]0)s$/.test(String(j.era)) ? j.era : '',
    text: s(j.text, 300),
    caption: s(j.caption, 200),
    entry: ids.includes(String(j.entry)) ? String(j.entry) : '',
    confidence: Math.max(0, Math.min(1, Number(j.confidence) || 0)),
  }
}

export async function analyzePhoto(dto: any): Promise<VisionResult> {
  const img = String(dto?.image || '')
  const mm = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(img)
  if (!mm) throw new BadRequestException('Зураг буруу')
  if (mm[2].length > 700_000) throw new BadRequestException('Зураг хэт том — 768px хүртэл жижигрүүлж илгээнэ үү')
  if (!process.env.ANTHROPIC_API_KEY) throw new ServiceUnavailableException('AI тохируулагдаагүй байна')
  client ||= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const entries: { id: string; name: string }[] = (Array.isArray(dto?.entries) ? dto.entries : []).slice(0, 80)
    .map((e: any) => ({ id: String(e?.id || '').slice(0, 60), name: String(e?.name || '').slice(0, 100) })).filter((e: any) => e.id && e.name)
  const filename = String(dto?.filename || '').slice(0, 120)
  const prompt = [
    'Та Монгол номын эх бэлтгэгч. Энэ зургийг хараад ЗӨВХӨН JSON буцаа:',
    '{"kind": "portrait|group|building|landscape|event|document|product|other", "people": тоо, "era": "1970s" маягийн ойролцоо арван жил эсвэл "", "text": "зурган дээр харагдах бичиг (ар талын гар бичмэл, шошго) яг байгаагаар, эсвэл \\"\\"", "caption": "монгол хэлээр богино тайлбар (хүний нэр ЗОХИОХГҮЙ — зөвхөн зурган дээрх бичиг эсвэл файлын нэрэнд байвал)", "entry": "доорх жагсаалтаас хамаарах хэсгийн id эсвэл \\"\\"", "confidence": 0-1}',
    'portrait — нэг хүний хөрөг; group — 3+ хүн (ангийн, гэр бүлийн зураг); event — баяр, хурал.',
    filename ? `Файлын нэр: ${filename}` : '',
    entries.length ? 'Номын хэсгүүд:\n' + entries.map((e) => `${e.id}: ${e.name}`).join('\n') : '',
  ].filter(Boolean).join('\n')
  let r: Anthropic.Message
  try {
    r = await client.messages.create({
      model: model(), max_tokens: 400,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: `image/${mm[1]}` as 'image/jpeg', data: mm[2] } },
        { type: 'text', text: prompt },
      ] }],
    })
  } catch (e: any) {
    // AI үйлчилгээний алдааг (түлхүүр, квот) хэрэглэгчид дотоод мэдээлэлгүйгээр
    const st = e?.status
    console.error('[catalog-vision]', st, e?.error?.error?.type || e?.message)
    throw new ServiceUnavailableException(st === 401 || st === 403 ? 'Зураг таних AI-ийн түлхүүр буруу байна — админд хандана уу' : st === 429 ? 'Зураг таних AI түр ачаалалтай, хэсэг хүлээгээд дахин оролдоно уу' : 'Зураг таних AI түр ажиллахгүй байна')
  }
  const text = r.content.map((c: any) => (c.type === 'text' ? c.text : '')).join('')
  return parseVision(text, entries.map((e) => e.id))
}
