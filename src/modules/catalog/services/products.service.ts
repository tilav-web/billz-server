import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { Product, ProductStatus } from '../entities/product.entity';
import { ProductVariant } from '../entities/product-variant.entity';
import { Barcode, BarcodeType } from '../entities/barcode.entity';
import { ProductImage } from '../entities/product-image.entity';
import { ProductPrice } from '../entities/product-price.entity';
import { PriceListsService } from './price-lists.service';
import { BarcodeLookupService } from './barcode-lookup.service';
import { CatalogSearchIndexer } from './catalog-search.indexer';
import { ensureUniqueSlug, slugify } from '../../../common/utils/slug.util';

export interface CreateVariantInput {
  sku?: string;
  name?: string | null;
  isDefault?: boolean;
  attributeValues?: Record<string, string>;
  costPrice?: string;
  defaultPrice?: string;
  minPrice?: string | null;
  weightGrams?: number | null;
  barcodes?: Array<{ code: string; type?: BarcodeType; isPrimary?: boolean }>;
  prices?: Array<{ priceListId: string; price: string; currency?: string }>;
}

export interface CreateProductInput {
  name: string;
  description?: string | null;
  sku?: string | null;
  categoryId?: string | null;
  brandId?: string | null;
  unitId?: string | null;
  isService?: boolean;
  isWeighed?: boolean;
  costMethod?: 'moving_average' | 'fifo' | null;
  attributes?: Record<string, unknown>;
  tags?: string[];
  status?: ProductStatus;
  hasVariants?: boolean;
  variants?: CreateVariantInput[];
  defaultVariant?: CreateVariantInput; // hasVariants=false uchun
}

export interface ListProductsFilter {
  page: number;
  limit: number;
  categoryId?: string;
  brandId?: string;
  status?: ProductStatus;
  search?: string;
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductVariant) private readonly variantRepo: Repository<ProductVariant>,
    @InjectRepository(Barcode) private readonly barcodeRepo: Repository<Barcode>,
    @InjectRepository(ProductImage) private readonly imageRepo: Repository<ProductImage>,
    @InjectRepository(ProductPrice) private readonly priceRepo: Repository<ProductPrice>,
    private readonly dataSource: DataSource,
    private readonly priceLists: PriceListsService,
    @Inject(forwardRef(() => BarcodeLookupService))
    private readonly barcodeLookup: BarcodeLookupService,
    @Inject(forwardRef(() => CatalogSearchIndexer)) private readonly indexer: CatalogSearchIndexer,
  ) {}

  async list(tenantId: string, filter: ListProductsFilter) {
    // Avval sahifa ID-larini joinsiz olamiz (collection join + skip/take TypeORM da
    // "databaseName" xatosini beradi), so'ng relationlar bilan to'liq yuklaymiz.
    const qb = this.productRepo.createQueryBuilder('p').where('p.tenant_id = :t', { t: tenantId });

    if (filter.categoryId) qb.andWhere('p.category_id = :c', { c: filter.categoryId });
    if (filter.brandId) qb.andWhere('p.brand_id = :b', { b: filter.brandId });
    if (filter.status) qb.andWhere('p.status = :s', { s: filter.status });
    if (filter.search) {
      qb.andWhere('p.name ILIKE :q', { q: `%${filter.search}%` });
    }

    const total = await qb.getCount();
    const pageRows = await qb
      .orderBy('p.created_at', 'DESC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit)
      .getMany();

    const ids = pageRows.map((r) => r.id);
    const items = ids.length
      ? await this.productRepo.find({
          where: { id: In(ids) },
          relations: ['variants', 'images'],
          order: { createdAt: 'DESC' },
        })
      : [];

    return {
      items,
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total,
        totalPages: Math.ceil(total / filter.limit),
      },
    };
  }

  async findById(tenantId: string, id: string): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { id, tenantId },
      relations: ['variants', 'variants.barcodes', 'images'],
    });
    if (!product)
      throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND', message: 'Mahsulot topilmadi' });
    return product;
  }

  async create(tenantId: string, input: CreateProductInput): Promise<Product> {
    // Validatsiya — barcode dublikatlar
    const allBarcodes: string[] = [];
    const allSkus: string[] = [];
    const collectVariant = (v?: CreateVariantInput): void => {
      if (!v) return;
      if (v.sku) allSkus.push(v.sku);
      for (const b of v.barcodes ?? []) allBarcodes.push(b.code);
    };
    if (input.hasVariants) {
      for (const v of input.variants ?? []) collectVariant(v);
    } else {
      collectVariant(input.defaultVariant);
    }
    await this.assertSkusFree(tenantId, allSkus);
    await this.assertBarcodesFree(tenantId, allBarcodes);

    const defaultPriceList = await this.priceLists.findDefault(tenantId);
    if (!defaultPriceList) {
      await this.priceLists.ensureDefaultForTenant(tenantId);
    }

    const slug = await ensureUniqueSlug(slugify(input.name), async (s) => {
      const c = await this.productRepo.count({ where: { tenantId, slug: s } });
      return c > 0;
    });

    const product = await this.dataSource.transaction(async (em) => {
      const created = em.create(Product, {
        tenantId,
        name: input.name,
        slug,
        description: input.description ?? null,
        sku: input.sku ?? null,
        categoryId: input.categoryId ?? null,
        brandId: input.brandId ?? null,
        unitId: input.unitId ?? null,
        hasVariants: input.hasVariants ?? false,
        status: input.status ?? 'active',
        isService: input.isService ?? false,
        isWeighed: input.isWeighed ?? false,
        costMethod: input.costMethod ?? null,
        attributes: input.attributes ?? {},
        tags: input.tags ?? [],
      });
      await em.save(created);

      const variantsInput = created.hasVariants
        ? (input.variants ?? [])
        : [input.defaultVariant ?? { isDefault: true }];

      for (let i = 0; i < variantsInput.length; i += 1) {
        const v = variantsInput[i];
        const variant = em.create(ProductVariant, {
          tenantId,
          productId: created.id,
          sku: v.sku ?? this.generateSku(created.id, i),
          name: v.name ?? null,
          isDefault: created.hasVariants ? v.isDefault === true : true,
          attributeValues: v.attributeValues ?? {},
          costPrice: v.costPrice ?? '0',
          defaultPrice: v.defaultPrice ?? '0',
          minPrice: v.minPrice ?? null,
          weightGrams: v.weightGrams ?? null,
          isActive: true,
        });
        await em.save(variant);

        // Barcodelar
        for (const b of v.barcodes ?? []) {
          const bc = em.create(Barcode, {
            tenantId,
            variantId: variant.id,
            code: b.code,
            type: b.type ?? 'EAN13',
            isPrimary: b.isPrimary ?? false,
          });
          await em.save(bc);
        }

        // Narxlar
        for (const p of v.prices ?? []) {
          const pp = em.create(ProductPrice, {
            tenantId,
            variantId: variant.id,
            priceListId: p.priceListId,
            price: p.price,
            currency: p.currency ?? 'UZS',
          });
          await em.save(pp);
        }
      }

      return created;
    });

    const reloaded = await this.findById(tenantId, product.id);

    // Cache invalidate (barcodelar uchun) — yangi yaratganda hech narsa kesh-da yo'q, lekin ehtiyot uchun
    await this.barcodeLookup.invalidateByVariants(reloaded.variants?.map((x) => x.id) ?? []);

    // Search indekslash (async, lekin fail ham bo'lsa mayli)
    void this.indexer.indexProduct(tenantId, reloaded.id).catch((err) => {
      this.logger.warn(`Search index failed: ${(err as Error).message}`);
    });

    return reloaded;
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<
      Pick<
        Product,
        | 'name'
        | 'description'
        | 'sku'
        | 'categoryId'
        | 'brandId'
        | 'unitId'
        | 'status'
        | 'attributes'
        | 'tags'
        | 'costMethod'
        | 'isService'
        | 'isWeighed'
      >
    >,
  ): Promise<Product> {
    const product = await this.findById(tenantId, id);
    Object.assign(product, input);
    await this.productRepo.save(product);

    const reloaded = await this.findById(tenantId, id);
    await this.barcodeLookup.invalidateByVariants(reloaded.variants?.map((x) => x.id) ?? []);
    void this.indexer.indexProduct(tenantId, id).catch(() => undefined);
    return reloaded;
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const product = await this.findById(tenantId, id);
    await this.dataSource.transaction(async (em) => {
      // Variant-level barcode/pricelarni soft o'chirib qo'yamiz
      await em.softDelete(ProductPrice, {
        tenantId,
        variantId: In(product.variants?.map((v) => v.id) ?? []),
      });
      await em.softDelete(Barcode, {
        tenantId,
        variantId: In(product.variants?.map((v) => v.id) ?? []),
      });
      await em.softDelete(ProductVariant, { tenantId, productId: id });
      await em.softDelete(Product, { id, tenantId });
    });
    await this.barcodeLookup.invalidateByVariants(product.variants?.map((v) => v.id) ?? []);
    void this.indexer
      .deleteProductByVariants(tenantId, product.variants?.map((v) => v.id) ?? [])
      .catch(() => undefined);
  }

  // ─── Variantlar ──────────────────────────────────────────────────
  async addVariant(
    tenantId: string,
    productId: string,
    input: CreateVariantInput,
  ): Promise<ProductVariant> {
    const product = await this.findById(tenantId, productId);
    if (!product.hasVariants) {
      throw new BadRequestException({
        code: 'PRODUCT_NOT_VARIANT',
        message: 'Bu mahsulot variantsiz, avval has_variants=true qiling',
      });
    }
    if (input.sku) await this.assertSkusFree(tenantId, [input.sku]);
    await this.assertBarcodesFree(
      tenantId,
      (input.barcodes ?? []).map((b) => b.code),
    );

    const variant = await this.dataSource.transaction(async (em) => {
      const v = em.create(ProductVariant, {
        tenantId,
        productId,
        sku: input.sku ?? this.generateSku(productId, (product.variants?.length ?? 0) + 1),
        name: input.name ?? null,
        isDefault: input.isDefault ?? false,
        attributeValues: input.attributeValues ?? {},
        costPrice: input.costPrice ?? '0',
        defaultPrice: input.defaultPrice ?? '0',
        minPrice: input.minPrice ?? null,
        weightGrams: input.weightGrams ?? null,
        isActive: true,
      });
      await em.save(v);
      for (const b of input.barcodes ?? []) {
        await em.save(
          em.create(Barcode, {
            tenantId,
            variantId: v.id,
            code: b.code,
            type: b.type ?? 'EAN13',
            isPrimary: b.isPrimary ?? false,
          }),
        );
      }
      for (const p of input.prices ?? []) {
        await em.save(
          em.create(ProductPrice, {
            tenantId,
            variantId: v.id,
            priceListId: p.priceListId,
            price: p.price,
            currency: p.currency ?? 'UZS',
          }),
        );
      }
      return v;
    });
    void this.indexer.indexProduct(tenantId, productId).catch(() => undefined);
    return variant;
  }

  async updateVariant(
    tenantId: string,
    variantId: string,
    input: Partial<
      Pick<
        ProductVariant,
        | 'name'
        | 'attributeValues'
        | 'costPrice'
        | 'defaultPrice'
        | 'minPrice'
        | 'weightGrams'
        | 'isActive'
        | 'isDefault'
      >
    >,
  ): Promise<ProductVariant> {
    const v = await this.variantRepo.findOne({ where: { id: variantId, tenantId } });
    if (!v)
      throw new NotFoundException({ code: 'VARIANT_NOT_FOUND', message: 'Variant topilmadi' });
    if (input.isDefault === true) {
      await this.variantRepo.update({ tenantId, productId: v.productId }, { isDefault: false });
    }
    Object.assign(v, input);
    await this.variantRepo.save(v);
    void this.indexer.indexProduct(tenantId, v.productId).catch(() => undefined);
    return v;
  }

  // ─── Barcodelar ──────────────────────────────────────────────────
  async addBarcode(
    tenantId: string,
    variantId: string,
    input: { code: string; type?: BarcodeType; isPrimary?: boolean },
  ): Promise<Barcode> {
    await this.assertBarcodesFree(tenantId, [input.code]);
    const v = await this.variantRepo.findOne({ where: { id: variantId, tenantId } });
    if (!v)
      throw new NotFoundException({ code: 'VARIANT_NOT_FOUND', message: 'Variant topilmadi' });

    if (input.isPrimary) {
      await this.barcodeRepo.update({ tenantId, variantId }, { isPrimary: false });
    }
    const bc = await this.barcodeRepo.save(
      this.barcodeRepo.create({
        tenantId,
        variantId,
        code: input.code,
        type: input.type ?? 'EAN13',
        isPrimary: input.isPrimary ?? false,
      }),
    );
    await this.barcodeLookup.invalidateByCode(input.code);
    void this.indexer.indexProduct(tenantId, v.productId).catch(() => undefined);
    return bc;
  }

  async removeBarcode(tenantId: string, barcodeId: string): Promise<void> {
    const bc = await this.barcodeRepo.findOne({ where: { id: barcodeId, tenantId } });
    if (!bc)
      throw new NotFoundException({ code: 'BARCODE_NOT_FOUND', message: 'Barcode topilmadi' });
    await this.barcodeRepo.delete(barcodeId);
    await this.barcodeLookup.invalidateByCode(bc.code);
  }

  // ─── Image-tasvirlar ─────────────────────────────────────────────
  async addImage(
    tenantId: string,
    productId: string,
    input: {
      variantId?: string | null;
      storageKey: string;
      url: string;
      contentType?: string | null;
      sizeBytes?: number | null;
      isPrimary?: boolean;
      alt?: string | null;
    },
  ): Promise<ProductImage> {
    const product = await this.findById(tenantId, productId);
    if (input.isPrimary) {
      await this.imageRepo.update({ tenantId, productId }, { isPrimary: false });
    }
    const img = await this.imageRepo.save(
      this.imageRepo.create({
        tenantId,
        productId,
        variantId: input.variantId ?? null,
        storageKey: input.storageKey,
        url: input.url,
        contentType: input.contentType ?? null,
        sizeBytes: input.sizeBytes ?? null,
        isPrimary: input.isPrimary ?? !product.images?.length,
        alt: input.alt ?? null,
        sortOrder: product.images?.length ?? 0,
      }),
    );
    void this.indexer.indexProduct(tenantId, productId).catch(() => undefined);
    return img;
  }

  async removeImage(tenantId: string, productId: string, imageId: string): Promise<ProductImage> {
    const img = await this.imageRepo.findOne({ where: { id: imageId, tenantId, productId } });
    if (!img) throw new NotFoundException({ code: 'IMAGE_NOT_FOUND', message: 'Rasm topilmadi' });
    await this.imageRepo.delete(imageId);
    void this.indexer.indexProduct(tenantId, productId).catch(() => undefined);
    return img;
  }

  // ─── Internal ────────────────────────────────────────────────────
  private async assertBarcodesFree(tenantId: string, codes: string[]): Promise<void> {
    if (codes.length === 0) return;
    const taken = await this.barcodeRepo.find({ where: { tenantId, code: In(codes) } });
    if (taken.length > 0) {
      throw new BadRequestException({
        code: 'BARCODE_TAKEN',
        message: `Barcode allaqachon mavjud: ${taken.map((b) => b.code).join(', ')}`,
      });
    }
  }

  private async assertSkusFree(tenantId: string, skus: string[]): Promise<void> {
    if (skus.length === 0) return;
    const taken = await this.variantRepo.find({ where: { tenantId, sku: In(skus) } });
    if (taken.length > 0) {
      throw new BadRequestException({
        code: 'SKU_TAKEN',
        message: `SKU allaqachon mavjud: ${taken.map((v) => v.sku).join(', ')}`,
      });
    }
  }

  private generateSku(productId: string, index: number): string {
    return `SKU-${productId.substring(0, 8)}-${index.toString().padStart(3, '0')}`;
  }
}
