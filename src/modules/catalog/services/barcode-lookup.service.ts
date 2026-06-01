import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Barcode } from '../entities/barcode.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { Product } from '../entities/product.entity';
import { CacheService } from '../../../infrastructure/cache/cache.service';

export interface BarcodeLookupResult {
  variantId: string;
  productId: string;
  productName: string;
  sku: string;
  variantName: string | null;
  defaultPrice: string;
  unitId: string | null;
  isWeighed: boolean;
  isService: boolean;
}

const CACHE_TTL_SECONDS = 300; // 5 min

@Injectable()
export class BarcodeLookupService {
  constructor(
    @InjectRepository(Barcode) private readonly barcodeRepo: Repository<Barcode>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    private readonly cache: CacheService,
  ) {}

  private cacheKey(tenantId: string, code: string): string {
    return `barcode:${tenantId}:${code}`;
  }

  async lookup(tenantId: string, code: string): Promise<BarcodeLookupResult> {
    const key = this.cacheKey(tenantId, code);
    const cached = await this.cache.get<BarcodeLookupResult>(key);
    if (cached) return cached;

    const rows: Array<{
      variant_id: string;
      product_id: string;
      product_name: string;
      sku: string;
      variant_name: string | null;
      default_price: string;
      unit_id: string | null;
      is_weighed: boolean;
      is_service: boolean;
    }> = await this.barcodeRepo.query(
      `SELECT v.id AS variant_id, p.id AS product_id, p.name AS product_name,
              v.sku, v.name AS variant_name, v.default_price, p.unit_id,
              p.is_weighed, p.is_service
       FROM barcodes b
       INNER JOIN product_variants v ON v.id = b.variant_id AND v.deleted_at IS NULL
       INNER JOIN products p ON p.id = v.product_id AND p.deleted_at IS NULL
       WHERE b.tenant_id = $1 AND b.code = $2 AND b.deleted_at IS NULL
       LIMIT 1`,
      [tenantId, code],
    );
    if (rows.length === 0) {
      throw new NotFoundException({ code: 'BARCODE_NOT_FOUND', message: 'Barcode topilmadi' });
    }
    const row = rows[0];
    const result: BarcodeLookupResult = {
      variantId: row.variant_id,
      productId: row.product_id,
      productName: row.product_name,
      sku: row.sku,
      variantName: row.variant_name,
      defaultPrice: row.default_price,
      unitId: row.unit_id,
      isWeighed: row.is_weighed,
      isService: row.is_service,
    };
    await this.cache.set(key, result, CACHE_TTL_SECONDS);
    return result;
  }

  async invalidateByCode(code: string): Promise<void> {
    // Hamma tenant uchun bo'lishi mumkin — patternda tenant_id wildcard.
    await this.cache.delByPattern(`barcode:*:${code}`);
  }

  async invalidateByVariants(variantIds: string[]): Promise<void> {
    if (variantIds.length === 0) return;
    const rows: Array<{ code: string }> = await this.barcodeRepo
      .createQueryBuilder('b')
      .select('b.code', 'code')
      .where('b.variant_id IN (:...ids)', { ids: variantIds })
      .getRawMany();
    if (rows.length === 0) return;
    await this.cache.del(rows.map((r) => `barcode:*:${r.code}`));
    // Lekin del to'g'ri match qilmaydi (wildcard yo'q). Pattern-search bilan tozalaymiz:
    for (const r of rows) {
      await this.cache.delByPattern(`barcode:*:${r.code}`);
    }
  }
}
