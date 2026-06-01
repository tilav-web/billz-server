import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';

import { CurrentTenantId, CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../../common/types/auth-user.type';
import { ProductsService } from '../services/products.service';
import { BarcodeLookupService } from '../services/barcode-lookup.service';
import { ProductImagesService } from '../services/product-images.service';
import { CatalogImportService } from '../services/catalog-import.service';
import { CatalogExportService } from '../services/catalog-export.service';
import { SearchService } from '../../../infrastructure/search/search.service';
import {
  CreateBarcodeDto,
  CreateProductDto,
  CreateVariantDto,
  ListProductsQueryDto,
  UpdateProductDto,
  UpdateVariantDto,
} from '../dto/product.dto';

@ApiTags('catalog/products')
@ApiBearerAuth('access-token')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly products: ProductsService,
    private readonly barcodeLookup: BarcodeLookupService,
    private readonly images: ProductImagesService,
    private readonly importer: CatalogImportService,
    private readonly exporter: CatalogExportService,
    private readonly search: SearchService,
  ) {}

  // ─── List & search ───────────────────────────────────────────────
  @Get()
  @ApiOperation({ summary: "Mahsulotlar ro'yxati (filter + search)" })
  @Permissions('product.read')
  async list(@CurrentTenantId() tenantId: string, @Query() query: ListProductsQueryDto) {
    // Agar search berilgan bo'lsa, Meilisearch orqali ketadi
    if (query.search && query.search.trim().length > 0) {
      const filters: string[] = [];
      if (query.categoryId) filters.push(`categoryId = "${query.categoryId}"`);
      if (query.brandId) filters.push(`brandId = "${query.brandId}"`);
      if (query.status) filters.push(`status = "${query.status}"`);
      const res = await this.search.search(tenantId, query.search, {
        limit: query.limit ?? 20,
        offset: ((query.page ?? 1) - 1) * (query.limit ?? 20),
        filter: filters.join(' AND ') || undefined,
      });
      return {
        items: res.hits,
        pagination: {
          page: query.page ?? 1,
          limit: query.limit ?? 20,
          total: res.total,
          totalPages: Math.ceil(res.total / (query.limit ?? 20)),
        },
      };
    }
    return this.products.list(tenantId, {
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      categoryId: query.categoryId,
      brandId: query.brandId,
      status: query.status,
    });
  }

  @Get(':id')
  @Permissions('product.read')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.products.findById(tenantId, id);
  }

  @Post()
  @Permissions('product.create')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateProductDto) {
    return this.products.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('product.update')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.products.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('product.delete')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.products.remove(tenantId, id);
  }

  // ─── Variantlar ──────────────────────────────────────────────────
  @Post(':id/variants')
  @Permissions('product.update')
  addVariant(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: CreateVariantDto,
  ) {
    return this.products.addVariant(tenantId, id, dto);
  }

  @Patch('variants/:variantId')
  @Permissions('product.update')
  updateVariant(
    @CurrentTenantId() tenantId: string,
    @Param('variantId', ParseUuidPipe) variantId: string,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.products.updateVariant(tenantId, variantId, dto);
  }

  // ─── Barcodelar ──────────────────────────────────────────────────
  @Post('variants/:variantId/barcodes')
  @Permissions('product.update')
  addBarcode(
    @CurrentTenantId() tenantId: string,
    @Param('variantId', ParseUuidPipe) variantId: string,
    @Body() dto: CreateBarcodeDto,
  ) {
    return this.products.addBarcode(tenantId, variantId, dto);
  }

  @Delete('barcodes/:barcodeId')
  @HttpCode(204)
  @Permissions('product.update')
  async removeBarcode(
    @CurrentTenantId() tenantId: string,
    @Param('barcodeId', ParseUuidPipe) barcodeId: string,
  ): Promise<void> {
    await this.products.removeBarcode(tenantId, barcodeId);
  }

  // ─── Barcode lookup (POS uchun) ─────────────────────────────────
  @Get('barcode-lookup/:code')
  @ApiOperation({ summary: "Barcode bo'yicha tezkor qidiruv (POS uchun, Redis cache)" })
  @ApiParam({ name: 'code', description: 'Barcode qiymati' })
  @Permissions('product.read')
  lookup(@CurrentTenantId() tenantId: string, @Param('code') code: string) {
    return this.barcodeLookup.lookup(tenantId, code);
  }

  // ─── Rasm yuklash ────────────────────────────────────────────────
  @Post(':id/images')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        isPrimary: { type: 'boolean' },
        alt: { type: 'string' },
        variantId: { type: 'string', format: 'uuid' },
      },
      required: ['file'],
    },
  })
  @Permissions('product.update')
  async uploadImage(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { isPrimary?: string; alt?: string; variantId?: string },
  ) {
    if (!file) {
      return { error: 'file kerak' };
    }
    return this.images.uploadAndAttach(
      tenantId,
      id,
      {
        buffer: file.buffer,
        contentType: file.mimetype,
        originalName: file.originalname,
        size: file.size,
      },
      {
        isPrimary: body.isPrimary === 'true',
        alt: body.alt ?? null,
        variantId: body.variantId ?? null,
      },
    );
  }

  @Delete(':id/images/:imageId')
  @HttpCode(204)
  @Permissions('product.update')
  async removeImage(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Param('imageId', ParseUuidPipe) imageId: string,
  ): Promise<void> {
    await this.images.detachAndRemove(tenantId, id, imageId);
  }

  // ─── Import (async, BullMQ) ──────────────────────────────────────
  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'XLSX/CSV import (asinx, BullMQ orqali)' })
  @Permissions('product.import')
  async importFile(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.importer.submitImport(tenantId, user.userId, {
      buffer: file.buffer,
      contentType: file.mimetype,
      originalName: file.originalname,
    });
  }

  @Get('import/:jobId')
  @Permissions('product.import')
  status(@Param('jobId') jobId: string) {
    return this.importer.getStatus(jobId);
  }

  // ─── Export (sync xlsx) ──────────────────────────────────────────
  @Get('export/xlsx')
  @ApiOperation({ summary: 'XLSX eksport (sinxron)' })
  @Permissions('product.export')
  async exportXlsx(@CurrentTenantId() tenantId: string, @Res() res: Response) {
    const { buffer, filename } = await this.exporter.exportXlsx(tenantId);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
