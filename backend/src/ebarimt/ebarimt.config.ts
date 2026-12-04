/**
 * И-баримтын тохиргоо (Railway env). Татварын албанд PosAPI-н холболт батлагдсаны дараа бөглөнө.
 *
 *   EBARIMT_MODE                off (анхдагч) | posapi
 *   EBARIMT_POSAPI_URL          PosService-ийн хаяг (жишээ нь тусдаа Railway service: http://posapi.railway.internal:7080)
 *   EBARIMT_MERCHANT_TIN        байгууллагын ТТД
 *   EBARIMT_POS_NO              ПОС-ийн дугаар (бүртгэлээс)
 *   EBARIMT_BRANCH_NO           салбарын дугаар (анхдагч 001)
 *   EBARIMT_DISTRICT_CODE       дүүрэг/хорооны код (жишээ нь 3502)
 *   EBARIMT_CLASSIFICATION_CODE БҮНА ангиллын код (хэвлэлийн үйлчилгээ) — ТЕГ-аас тодруулна
 *   EBARIMT_CITY_TAX_RATE       хотын татварын хувь (хэвлэлд 0)
 *   EBARIMT_INFO_URL            регистрээс ТТД тодорхойлох нийтийн API (анхдагч https://api.ebarimt.mn)
 */
export type EbarimtConfig = {
  mode: 'off' | 'posapi'
  posapiUrl: string
  merchantTin: string
  posNo: string
  branchNo: string
  districtCode: string
  classificationCode: string
  cityTaxRate: number
  vatRate: number
  infoUrl: string
}

export function loadEbarimtConfig(env: NodeJS.ProcessEnv = process.env): EbarimtConfig {
  return {
    mode: env.EBARIMT_MODE === 'posapi' ? 'posapi' : 'off',
    posapiUrl: String(env.EBARIMT_POSAPI_URL || '').replace(/\/+$/, ''),
    merchantTin: String(env.EBARIMT_MERCHANT_TIN || ''),
    posNo: String(env.EBARIMT_POS_NO || ''),
    branchNo: String(env.EBARIMT_BRANCH_NO || '001'),
    districtCode: String(env.EBARIMT_DISTRICT_CODE || ''),
    classificationCode: String(env.EBARIMT_CLASSIFICATION_CODE || ''),
    cityTaxRate: Number(env.EBARIMT_CITY_TAX_RATE || 0) || 0,
    vatRate: 0.1,
    infoUrl: String(env.EBARIMT_INFO_URL || 'https://api.ebarimt.mn').replace(/\/+$/, ''),
  }
}

/** Илгээхэд дутуу байгаа тохиргоо (админд харуулна) */
export function missingEbarimtConfig(c: EbarimtConfig): string[] {
  if (c.mode !== 'posapi') return ['EBARIMT_MODE=posapi']
  const need: Array<[keyof EbarimtConfig, string]> = [
    ['posapiUrl', 'EBARIMT_POSAPI_URL'], ['merchantTin', 'EBARIMT_MERCHANT_TIN'], ['posNo', 'EBARIMT_POS_NO'],
    ['districtCode', 'EBARIMT_DISTRICT_CODE'], ['classificationCode', 'EBARIMT_CLASSIFICATION_CODE'],
  ]
  return need.filter(([k]) => !c[k]).map(([, n]) => n)
}
