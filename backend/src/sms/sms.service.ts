import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'
import axios from 'axios'

/**
 * SMS илгээгч. Үйлчилгээ үзүүлэгчээс (Messagepro, CallPro, Skytel, Unitel …) хамаарахгүй — HTTP хаягийн
 * загвараар тохируулна:
 *
 *   SMS_MODE   off (анхдагч) | http
 *   SMS_URL    жишээ: https://api.messagepro.mn/send?key={key}&from={from}&to={to}&text={text}
 *   SMS_KEY    үйлчилгээний түлхүүр (URL-д {key})
 *   SMS_FROM   илгээгчийн дугаар/нэр (URL-д {from})
 *
 * off үед мессеж явахгүй, гэхдээ sms_logs-д «off» гэж хадгалагдана — холбохоос өмнө юу явах байсныг харна.
 * Нэг зорилго + нэг захиалга + нэг дугаарт нэг л удаа (давхардахгүй).
 */
export type SmsConfig = { mode: 'off' | 'http'; url: string; key: string; from: string }

export function loadSmsConfig(env: NodeJS.ProcessEnv = process.env): SmsConfig {
  return { mode: env.SMS_MODE === 'http' ? 'http' : 'off', url: String(env.SMS_URL || ''), key: String(env.SMS_KEY || ''), from: String(env.SMS_FROM || '') }
}

/** Монгол гар утас: 8 оронтой (+976 / 976 угтвартай байж болно) */
export function normalizeMnPhone(raw: unknown): string | null {
  const d = String(raw || '').replace(/\D/g, '').replace(/^976(?=\d{8}$)/, '')
  return /^[6-9]\d{7}$/.test(d) ? d : null
}

export function buildSmsUrl(cfg: SmsConfig, to: string, text: string) {
  const enc = encodeURIComponent
  return cfg.url.replace(/\{to\}/g, enc(to)).replace(/\{text\}/g, enc(text)).replace(/\{key\}/g, enc(cfg.key)).replace(/\{from\}/g, enc(cfg.from))
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name)
  constructor(private readonly ds: DataSource) {}

  config() { return loadSmsConfig() }

  async send(rawPhone: unknown, body: string, purpose: string, refId?: string | null): Promise<'sent' | 'off' | 'failed' | 'skipped'> {
    const to = normalizeMnPhone(rawPhone)
    if (!to) return 'skipped'
    const text = body.slice(0, 300)
    const cfg = this.config()
    const live = cfg.mode === 'http' && !!cfg.url
    let id: string | null = null
    try {
      const rows = await this.ds.query(
        `INSERT INTO sms_logs (to_phone, body, purpose, ref_id, status) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING RETURNING id`,
        [to, text, purpose, refId || null, live ? 'queued' : 'off'],
      )
      id = rows?.[0]?.id || null
      if (!id) return 'skipped' // аль хэдийн явуулсан
    } catch (e: any) {
      this.logger.warn(`sms_logs: ${e.message}`)
    }
    if (!live) return 'off'
    try {
      const res = await axios.get(buildSmsUrl(cfg, to, text), { timeout: 15000, validateStatus: () => true })
      const ok = res.status >= 200 && res.status < 300
      if (id) await this.ds.query(`UPDATE sms_logs SET status = $2, error = $3 WHERE id = $1`, [id, ok ? 'sent' : 'failed', ok ? null : `HTTP ${res.status}: ${String(JSON.stringify(res.data)).slice(0, 300)}`]).catch(() => {})
      return ok ? 'sent' : 'failed'
    } catch (e: any) {
      if (id) await this.ds.query(`UPDATE sms_logs SET status = 'failed', error = $2 WHERE id = $1`, [id, String(e?.message).slice(0, 300)]).catch(() => {})
      return 'failed'
    }
  }

  async log(limit = 200) {
    const cfg = this.config()
    const rows = await this.ds.query(`SELECT id, to_phone, body, purpose, ref_id, status, error, created_at FROM sms_logs ORDER BY created_at DESC LIMIT $1`, [limit]).catch(() => [])
    const counts = await this.ds.query(`SELECT status, COUNT(*)::int AS n FROM sms_logs WHERE created_at > now() - interval '30 days' GROUP BY 1`).catch(() => [])
    return {
      config: { mode: cfg.mode, connected: cfg.mode === 'http' && !!cfg.url, from: cfg.from || null },
      counts: Object.fromEntries(counts.map((c: any) => [c.status, c.n])),
      rows: rows.map((r: any) => ({ ...r, to_phone: `${String(r.to_phone).slice(0, 2)}****${String(r.to_phone).slice(-2)}` })),
    }
  }
}
