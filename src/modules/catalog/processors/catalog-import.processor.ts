import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import * as ExcelJS from 'exceljs';
import { Readable } from 'node:stream';

import { QUEUE_NAMES } from '../../../infrastructure/queue/queue.module';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { S3Config } from '../../../config/s3.config';
import { ProductsService } from '../services/products.service';
import { ImportJobData } from '../services/catalog-import.service';

interface ImportRow {
  name?: string;
  sku?: string;
  barcode?: string;
  category?: string;
  brand?: string;
  price?: number;
  cost?: number;
  description?: string;
}

@Processor(QUEUE_NAMES.CATALOG_IMPORT)
export class CatalogImportProcessor extends WorkerHost {
  private readonly logger = new Logger(CatalogImportProcessor.name);
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(
    config: ConfigService,
    private readonly products: ProductsService,
  ) {
    super();
    const cfg = config.getOrThrow<S3Config>('s3');
    this.bucket = cfg.bucket;
    this.s3 = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      credentials: { accessKeyId: cfg.accessKey, secretAccessKey: cfg.secretKey },
      forcePathStyle: cfg.forcePathStyle,
    });
  }

  async process(
    job: Job<ImportJobData>,
  ): Promise<{ created: number; failed: number; errors: string[] }> {
    const { tenantId, storageKey, contentType } = job.data;
    this.logger.log(`Import boshlandi: tenant=${tenantId}, key=${storageKey}`);

    const buffer = await this.fetchBuffer(storageKey);
    const rows = await this.parseRows(buffer, contentType);
    let created = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (!row.name) {
        failed += 1;
        errors.push(`Row ${i + 2}: name bo'sh`);
        continue;
      }
      try {
        await this.products.create(tenantId, {
          name: row.name,
          sku: row.sku ?? null,
          description: row.description ?? null,
          defaultVariant: {
            sku: row.sku,
            costPrice: row.cost ? row.cost.toString() : '0',
            defaultPrice: row.price ? row.price.toString() : '0',
            barcodes: row.barcode ? [{ code: row.barcode }] : undefined,
          },
        });
        created += 1;
      } catch (err) {
        failed += 1;
        errors.push(`Row ${i + 2}: ${(err as Error).message}`);
      }
      if ((i + 1) % 10 === 0) {
        await job.updateProgress(Math.round(((i + 1) / rows.length) * 100));
      }
    }
    return { created, failed, errors: errors.slice(0, 100) };
  }

  private async fetchBuffer(key: string): Promise<Buffer> {
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error("S3 javobi bo'sh");
    const stream = res.Body as Readable;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
    }
    return Buffer.concat(chunks);
  }

  private async parseRows(buffer: Buffer, contentType: string): Promise<ImportRow[]> {
    const workbook = new ExcelJS.Workbook();
    if (contentType === 'text/csv') {
      const csvText = buffer.toString('utf8');
      const sheet = workbook.addWorksheet('Sheet1');
      const lines = csvText
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      for (const line of lines) {
        const cols = this.parseCsvLine(line);
        sheet.addRow(cols);
      }
    } else {
      // exceljs ArrayBuffer kutadi — Buffer-dan ko'chirma ArrayBuffer chiqaramiz.
      const ab = buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength,
      ) as ArrayBuffer;
      await workbook.xlsx.load(ab);
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];
    const header: string[] = [];
    const headerRow = sheet.getRow(1);
    headerRow.eachCell((cell, col) => {
      header[col] = String(cell.value ?? '')
        .trim()
        .toLowerCase();
    });

    const rows: ImportRow[] = [];
    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const obj: Record<string, unknown> = {};
      row.eachCell((cell, col) => {
        const key = header[col];
        if (!key) return;
        obj[key] = cell.value;
      });
      rows.push({
        name: obj.name ? String(obj.name) : undefined,
        sku: obj.sku ? String(obj.sku) : undefined,
        barcode: obj.barcode ? String(obj.barcode) : undefined,
        category: obj.category ? String(obj.category) : undefined,
        brand: obj.brand ? String(obj.brand) : undefined,
        price: obj.price !== undefined ? Number(obj.price) : undefined,
        cost: obj.cost !== undefined ? Number(obj.cost) : undefined,
        description: obj.description ? String(obj.description) : undefined,
      });
    });
    return rows;
  }

  private parseCsvLine(line: string): string[] {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }
}
