import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';

import { BaseEntity } from '../../../common/entities/base.entity';
import { ProductVariant } from './product-variant.entity';

export type BarcodeType = 'EAN13' | 'EAN8' | 'UPC' | 'CODE128' | 'CODE39' | 'QR' | 'OTHER';

@Entity({ name: 'barcodes' })
@Index('idx_barcodes_tenant', ['tenantId'])
@Index('idx_barcodes_variant', ['variantId'])
@Index('uq_barcodes_tenant_code', ['tenantId', 'code'], { unique: true })
export class Barcode extends BaseEntity {
  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  @Column({ name: 'variant_id', type: 'uuid' })
  variantId!: string;

  @Column({ name: 'code', type: 'varchar', length: 64 })
  code!: string;

  @Column({ name: 'type', type: 'varchar', length: 16, default: 'EAN13' })
  type!: BarcodeType;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary!: boolean;

  @ManyToOne(() => ProductVariant, (v) => v.barcodes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'variant_id' })
  variant?: ProductVariant;
}
