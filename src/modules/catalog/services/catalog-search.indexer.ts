import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Product } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { Barcode } from '../entities/barcode.entity';
import { ProductImage } from '../entities/product-image.entity';
import { Category } from '../entities/category.entity';
import { Brand } from '../entities/brand.entity';
import { ProductSearchDoc, SearchService } from '../../../infrastructure/search/search.service';

@Injectable()
export class CatalogSearchIndexer {
  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Barcode) private readonly barcodeRepo: Repository<Barcode>,
    @InjectRepository(ProductImage) private readonly imageRepo: Repository<ProductImage>,
    @InjectRepository(Category) private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Brand) private readonly brandRepo: Repository<Brand>,
    private readonly search: SearchService,
  ) {}

  async indexProduct(tenantId: string, productId: string): Promise<void> {
    const docs = await this.buildDocs(tenantId, productId);
    if (docs.length === 0) return;
    await this.search.upsertProducts(tenantId, docs);
  }

  async deleteProductByVariants(tenantId: string, variantIds: string[]): Promise<void> {
    for (const id of variantIds) {
      await this.search.deleteProduct(tenantId, id).catch(() => undefined);
    }
  }

  async reindexTenant(tenantId: string): Promise<number> {
    const products = await this.productRepo.find({ where: { tenantId } });
    let count = 0;
    for (const p of products) {
      const docs = await this.buildDocs(tenantId, p.id);
      if (docs.length > 0) {
        await this.search.upsertProducts(tenantId, docs);
        count += docs.length;
      }
    }
    return count;
  }

  private async buildDocs(tenantId: string, productId: string): Promise<ProductSearchDoc[]> {
    const product = await this.productRepo.findOne({ where: { id: productId, tenantId } });
    if (!product) return [];

    const variants = await this.variantRepo.find({ where: { tenantId, productId } });
    if (variants.length === 0) return [];

    const variantIds = variants.map((v) => v.id);
    const barcodes = await this.barcodeRepo.find({
      where: variantIds.map((id) => ({ tenantId, variantId: id })),
    });
    const images = await this.imageRepo.find({ where: { tenantId, productId } });

    const category = product.categoryId
      ? await this.categoryRepo.findOne({ where: { id: product.categoryId, tenantId } })
      : null;
    const brand = product.brandId
      ? await this.brandRepo.findOne({ where: { id: product.brandId, tenantId } })
      : null;

    const primaryImage = images.find((i) => i.isPrimary) ?? images[0];

    return variants.map((v) => ({
      id: v.id,
      tenantId,
      productId: product.id,
      variantId: v.id,
      sku: v.sku,
      name: product.name,
      fullName: v.name ? `${product.name} ${v.name}` : product.name,
      description: product.description,
      categoryId: product.categoryId,
      categoryPath: category?.path ?? null,
      brandId: product.brandId,
      brandName: brand?.name ?? null,
      barcodes: barcodes.filter((b) => b.variantId === v.id).map((b) => b.code),
      status: product.status,
      price: parseFloat(v.defaultPrice ?? '0'),
      costPrice: parseFloat(v.costPrice ?? '0'),
      isService: product.isService,
      isWeighed: product.isWeighed,
      tags: product.tags ?? [],
      imageUrl: primaryImage?.url ?? null,
      updatedAt: product.updatedAt.toISOString(),
    }));
  }
}
