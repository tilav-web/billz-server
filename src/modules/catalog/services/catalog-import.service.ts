import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import { QUEUE_NAMES } from '../../../infrastructure/queue/queue.module';
import { StorageService } from '../../../infrastructure/storage/storage.service';

export interface ImportJobData {
  tenantId: string;
  uploaderUserId: string;
  storageKey: string;
  originalName?: string;
  contentType: string;
}

@Injectable()
export class CatalogImportService {
  constructor(
    private readonly storage: StorageService,
    @InjectQueue(QUEUE_NAMES.CATALOG_IMPORT) private readonly importQueue: Queue<ImportJobData>,
  ) {}

  async submitImport(
    tenantId: string,
    uploaderUserId: string,
    file: { buffer: Buffer; contentType: string; originalName?: string },
  ): Promise<{ jobId: string }> {
    const allowed = [
      'text/csv',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (!allowed.includes(file.contentType)) {
      throw new BadRequestException({
        code: 'INVALID_IMPORT_TYPE',
        message: 'Faqat CSV yoki XLSX qabul qilinadi',
      });
    }
    const uploaded = await this.storage.upload({
      buffer: file.buffer,
      contentType: file.contentType,
      originalName: file.originalName,
      keyPrefix: `imports/${tenantId}`,
      acl: 'private',
    });
    const job = await this.importQueue.add(
      'catalog-import',
      {
        tenantId,
        uploaderUserId,
        storageKey: uploaded.key,
        originalName: file.originalName,
        contentType: file.contentType,
      },
      { jobId: undefined },
    );
    return { jobId: String(job.id) };
  }

  async getStatus(jobId: string) {
    const job = await this.importQueue.getJob(jobId);
    if (!job) return null;
    const state = await job.getState();
    return {
      id: String(job.id),
      state,
      progress: job.progress,
      processedOn: job.processedOn,
      finishedOn: job.finishedOn,
      failedReason: job.failedReason,
      returnvalue: job.returnvalue,
    };
  }
}
