import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

export type EbarimtStatus = 'pending' | 'sent' | 'failed' | 'returned' | 'skipped'

/** И-баримт — migrations/2026-12-04-02-ebarimt-receipts.sql */
@Entity('ebarimt_receipts')
export class EbarimtReceipt {
  @PrimaryGeneratedColumn('uuid') id: string
  @Index() @Column({ type: 'uuid' }) order_id: string
  @Column({ default: 'person' }) buyer_type: 'person' | 'company'
  @Column({ nullable: true }) buyer_reg_no: string
  @Column({ nullable: true }) buyer_tin: string
  @Column({ nullable: true }) buyer_name: string
  @Column({ default: 'B2C_RECEIPT' }) receipt_type: string
  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 }) total_amount: number
  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 }) total_vat: number
  @Column({ type: 'numeric', precision: 14, scale: 2, default: 0 }) total_city_tax: number
  @Column({ type: 'jsonb', nullable: true }) payload: Record<string, any>
  @Index() @Column({ default: 'pending' }) status: EbarimtStatus
  @Column({ nullable: true }) ddtd: string
  @Column({ nullable: true }) lottery: string
  @Column({ type: 'text', nullable: true }) qr_data: string
  @Column({ nullable: true }) receipt_date: string
  @Column({ type: 'text', nullable: true }) error: string
  @Column({ type: 'int', default: 0 }) attempts: number
  @Column({ type: 'timestamptz', nullable: true }) sent_at: Date
  @Column({ type: 'timestamptz', nullable: true }) returned_at: Date
  @CreateDateColumn({ type: 'timestamptz' }) created_at: Date
  @UpdateDateColumn({ type: 'timestamptz' }) updated_at: Date
}
