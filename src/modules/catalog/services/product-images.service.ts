import { BadRequestException, Injectable } from '@nestjs/common';

import { StorageService } from '../../../infrastructure/storage/storage.service';
import { ProductsService } from './products.service';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export interface UploadedImagePayload {
  buffer: Buffer;
  contentType: string;
  originalName?: string;
  size: number;
}

@Injectable()
export class ProductImagesService {
  constructor(
    private readonly storage: StorageService,
    private readonly products: ProductsService,
  ) {}

  async uploadAndAttach(
    tenantId: string,
    productId: string,
    file: UploadedImagePayload,
    opts: { variantId?: string | null; isPrimary?: boolean; alt?: string | null } = {},
  ) {
    if (!ALLOWED_TYPES.has(file.contentType)) {
      throw new BadRequestException({
        code: 'INVALID_IMAGE_TYPE',
        message: 'JPEG/PNG/WEBP/GIF qabul qilinadi',
      });
    }
    if (file.size > MAX_IMAGE_SIZE) {
      throw new BadRequestException({ code: 'IMAGE_TOO_LARGE', message: "Maksimal o'lcham 5MB" });
    }
    const upload = await this.storage.upload({
      buffer: file.buffer,
      contentType: file.contentType,
      originalName: file.originalName,
      keyPrefix: `products/${tenantId}/${productId}`,
    });
    return this.products.addImage(tenantId, productId, {
      variantId: opts.variantId ?? null,
      storageKey: upload.key,
      url: upload.url,
      contentType: upload.contentType,
      sizeBytes: upload.size,
      isPrimary: opts.isPrimary ?? false,
      alt: opts.alt ?? null,
    });
  }

  async detachAndRemove(tenantId: string, productId: string, imageId: string): Promise<void> {
    const img = await this.products.removeImage(tenantId, productId, imageId);
    await this.storage.remove(img.storageKey).catch(() => undefined);
  }
}
