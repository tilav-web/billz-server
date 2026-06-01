import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Category } from './entities/category.entity';
import { Brand } from './entities/brand.entity';
import { Unit } from './entities/unit.entity';
import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { Barcode } from './entities/barcode.entity';
import { ProductImage } from './entities/product-image.entity';
import { PriceList } from './entities/price-list.entity';
import { ProductPrice } from './entities/product-price.entity';

import { CategoriesService } from './services/categories.service';
import { BrandsService } from './services/brands.service';
import { UnitsService } from './services/units.service';
import { AttributesService } from './services/attributes.service';
import { PriceListsService } from './services/price-lists.service';
import { ProductsService } from './services/products.service';
import { BarcodeLookupService } from './services/barcode-lookup.service';
import { CatalogSearchIndexer } from './services/catalog-search.indexer';
import { ProductImagesService } from './services/product-images.service';
import { CatalogImportService } from './services/catalog-import.service';
import { CatalogExportService } from './services/catalog-export.service';
import { CatalogImportProcessor } from './processors/catalog-import.processor';

import { CategoriesController } from './controllers/categories.controller';
import { BrandsController } from './controllers/brands.controller';
import { UnitsController } from './controllers/units.controller';
import { AttributesController } from './controllers/attributes.controller';
import { PriceListsController } from './controllers/price-lists.controller';
import { ProductsController } from './controllers/products.controller';
import { QueueModule } from '../../infrastructure/queue/queue.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Category,
      Brand,
      Unit,
      Attribute,
      AttributeValue,
      Product,
      ProductVariant,
      Barcode,
      ProductImage,
      PriceList,
      ProductPrice,
    ]),
    QueueModule,
  ],
  providers: [
    CategoriesService,
    BrandsService,
    UnitsService,
    AttributesService,
    PriceListsService,
    ProductsService,
    BarcodeLookupService,
    CatalogSearchIndexer,
    ProductImagesService,
    CatalogImportService,
    CatalogExportService,
    CatalogImportProcessor,
  ],
  controllers: [
    CategoriesController,
    BrandsController,
    UnitsController,
    AttributesController,
    PriceListsController,
    ProductsController,
  ],
  exports: [
    CategoriesService,
    BrandsService,
    UnitsService,
    AttributesService,
    PriceListsService,
    ProductsService,
    BarcodeLookupService,
    CatalogSearchIndexer,
    TypeOrmModule,
  ],
})
export class CatalogModule {}
