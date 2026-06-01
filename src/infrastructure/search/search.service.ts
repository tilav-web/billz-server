import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Index, MeiliSearch } from 'meilisearch';

import { MeilisearchConfig } from '../../config/meilisearch.config';

export interface ProductSearchDoc {
  id: string;
  tenantId: string;
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  fullName: string;
  description?: string | null;
  categoryId?: string | null;
  categoryPath?: string | null;
  brandId?: string | null;
  brandName?: string | null;
  barcodes: string[];
  status: string;
  price: number;
  costPrice: number;
  isService: boolean;
  isWeighed: boolean;
  tags: string[];
  imageUrl?: string | null;
  updatedAt: string;
}

const PRODUCTS_INDEX_PREFIX = 'products_';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private readonly client: MeiliSearch;
  private readonly initializedIndexes = new Set<string>();

  constructor(config: ConfigService) {
    const cfg = config.getOrThrow<MeilisearchConfig>('meilisearch');
    this.client = new MeiliSearch({ host: cfg.host, apiKey: cfg.masterKey });
  }

  /** Health-check uchun — Meilisearch javob berayotganini tekshiradi. */
  async isHealthy(): Promise<boolean> {
    const res = await this.client.health();
    return res.status === 'available';
  }

  productsIndexName(tenantId: string): string {
    return `${PRODUCTS_INDEX_PREFIX}${tenantId.replace(/-/g, '_')}`;
  }

  async productsIndex(tenantId: string): Promise<Index<ProductSearchDoc>> {
    const name = this.productsIndexName(tenantId);
    const index = this.client.index<ProductSearchDoc>(name);
    if (!this.initializedIndexes.has(name)) {
      try {
        await this.client.createIndex(name, { primaryKey: 'id' });
      } catch {
        // mavjud bo'lsa ham mayli
      }
      try {
        await index.updateSettings({
          searchableAttributes: [
            'name',
            'fullName',
            'sku',
            'barcodes',
            'brandName',
            'description',
            'tags',
          ],
          filterableAttributes: [
            'categoryId',
            'brandId',
            'status',
            'isService',
            'isWeighed',
            'tags',
          ],
          sortableAttributes: ['updatedAt', 'price', 'name'],
        });
      } catch (err) {
        this.logger.warn(`Index settings o'rnatib bo'lmadi: ${(err as Error).message}`);
      }
      this.initializedIndexes.add(name);
    }
    return index;
  }

  async upsertProducts(tenantId: string, docs: ProductSearchDoc[]): Promise<void> {
    if (docs.length === 0) return;
    const idx = await this.productsIndex(tenantId);
    await idx.addDocuments(docs);
  }

  async deleteProduct(tenantId: string, variantId: string): Promise<void> {
    const idx = await this.productsIndex(tenantId);
    await idx.deleteDocument(variantId);
  }

  async search(
    tenantId: string,
    query: string,
    opts: {
      limit?: number;
      offset?: number;
      filter?: string;
      sort?: string[];
    } = {},
  ): Promise<{ hits: ProductSearchDoc[]; total: number }> {
    const idx = await this.productsIndex(tenantId);
    const result = await idx.search(query, {
      limit: opts.limit ?? 20,
      offset: opts.offset ?? 0,
      filter: opts.filter,
      sort: opts.sort,
    });
    return { hits: result.hits as ProductSearchDoc[], total: result.estimatedTotalHits ?? 0 };
  }
}
