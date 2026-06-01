import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as ExcelJS from 'exceljs';

import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { Barcode } from '../entities/barcode.entity';

/**
 * Sodda export — XLSX bufferini darhol qaytaradi (sinxron).
 * Katta hajmlar uchun kelajakda BullMQ orqali asinx versiya kerak.
 */
@Injectable()
export class CatalogExportService {
  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Barcode) private readonly barcodeRepo: Repository<Barcode>,
  ) {}

  async exportXlsx(tenantId: string): Promise<{ buffer: Buffer; filename: string }> {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Products');
    sheet.columns = [
      { header: 'name', key: 'name', width: 30 },
      { header: 'sku', key: 'sku', width: 20 },
      { header: 'barcode', key: 'barcode', width: 20 },
      { header: 'price', key: 'price', width: 12 },
      { header: 'cost', key: 'cost', width: 12 },
      { header: 'description', key: 'description', width: 40 },
    ];

    const products = await this.productRepo.find({ where: { tenantId } });
    const productIds = products.map((p) => p.id);
    const variants = productIds.length
      ? await this.variantRepo
          .createQueryBuilder('v')
          .where('v.tenant_id = :t AND v.product_id IN (:...ids)', { t: tenantId, ids: productIds })
          .getMany()
      : [];

    const variantIds = variants.map((v) => v.id);
    const barcodes = variantIds.length
      ? await this.barcodeRepo
          .createQueryBuilder('b')
          .where('b.tenant_id = :t AND b.variant_id IN (:...ids)', { t: tenantId, ids: variantIds })
          .getMany()
      : [];

    const variantsByProduct = new Map<string, ProductVariant[]>();
    for (const v of variants) {
      const arr = variantsByProduct.get(v.productId) ?? [];
      arr.push(v);
      variantsByProduct.set(v.productId, arr);
    }
    const barcodeByVariant = new Map<string, Barcode>();
    for (const b of barcodes) {
      if (!barcodeByVariant.has(b.variantId) || b.isPrimary) {
        barcodeByVariant.set(b.variantId, b);
      }
    }

    for (const p of products) {
      const vs = variantsByProduct.get(p.id) ?? [];
      for (const v of vs) {
        sheet.addRow({
          name: p.name + (v.name ? ` ${v.name}` : ''),
          sku: v.sku,
          barcode: barcodeByVariant.get(v.id)?.code ?? '',
          price: parseFloat(v.defaultPrice ?? '0'),
          cost: parseFloat(v.costPrice ?? '0'),
          description: p.description ?? '',
        });
      }
    }

    const buf = await wb.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(buf),
      filename: `products-${tenantId.slice(0, 8)}-${Date.now()}.xlsx`,
    };
  }
}
