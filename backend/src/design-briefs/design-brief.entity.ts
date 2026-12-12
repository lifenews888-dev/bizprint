import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'

/**
 * DesignBrief — захиалга өгөхөөс өмнө хэрэглэгчийн дизайны санааг цуглуулах
 * нээлттэй бриф (/brief). Нэвтрэлтгүй ирж болно.
 *
 * Төлөв: new → contacted → quoted → won | archived
 */
export const BRIEF_STATUSES = ['new', 'contacted', 'quoted', 'won', 'archived'] as const
export type BriefStatus = (typeof BRIEF_STATUSES)[number]

export type BriefFile = { url: string; name: string; kind: 'reference' | 'logo' | 'photo' }
export type BriefScope = 'free' | 'quote'

@Entity('design_briefs')
export class DesignBrief {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index('IDX_design_briefs_code', { unique: true })
  @Column({ length: 20 })
  code: string

  @Column({ type: 'uuid', nullable: true })
  customer_id: string | null

  @Column({ length: 120 })
  name: string

  @Column({ length: 40 })
  phone: string

  @Column({ length: 160, nullable: true })
  email: string | null

  @Column({ length: 160, nullable: true })
  company: string | null

  /** Бүтээгдэхүүний төрөл (сайтын ангиллын slug эсвэл чөлөөт текст) */
  @Column({ length: 80 })
  product: string

  @Column({ length: 120, nullable: true })
  size: string | null

  @Column({ type: 'int', nullable: true })
  quantity: number | null

  @Column({ type: 'date', nullable: true })
  deadline: string | null

  /** Хэнд зориулсан / ямар зорилготой */
  @Column({ type: 'text', nullable: true })
  audience: string | null

  /** Таалагдсан стилийн картын id-ууд */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  liked_styles: string[]

  /** Таалагдаагүй стилийн картын id-ууд */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  disliked_styles: string[]

  /** Слайдерууд: { classic_modern, simple_rich, calm_bold } → 0..100 */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  sliders: Record<string, number>

  /** Сонгосон өнгөний палетын id эсвэл брэндийн HEX өнгөнүүд */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  colors: string[]

  /** Дизайнд орох эцсийн текст */
  @Column({ type: 'text', nullable: true })
  text_content: string | null

  @Column({ type: 'text', nullable: true })
  reference_links: string | null

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @Column({ type: 'jsonb', default: () => "'[]'" })
  files: BriefFile[]

  /**
   * Эх бэлтгэлийн дэлгэрэнгүй: { product_id, business: {...}, answers: {...}, look, when }
   * Бүтээгдэхүүн бүрийн асуулт өөр тул JSON-оор хадгална.
   */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  details: Record<string, any>

  /** free — энгийн эх бэлтгэл үнэгүй; quote — том ажил, үнэ тохиролцоно */
  @Column({ length: 16, default: 'free' })
  scope: BriefScope

  @Column({ length: 20, default: 'new' })
  status: BriefStatus

  @Column({ type: 'text', nullable: true })
  admin_note: string | null

  /** Дизайнерын самбарт илгээсэн ажил (DesignRequest) */
  @Column({ type: 'uuid', nullable: true })
  design_request_id: string | null

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}
