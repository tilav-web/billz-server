import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';

import { S3Config } from '../../config/s3.config';

export interface UploadInput {
  buffer: Buffer;
  contentType: string;
  originalName?: string;
  keyPrefix: string; // misol: 'products/<tenantId>'
  acl?: 'public' | 'private';
}

export interface UploadResult {
  key: string;
  url: string; // ko'rinadigan URL (public) yoki API-relative
  size: number;
  contentType: string;
}

@Injectable()
export class StorageService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly cfg: S3Config;
  private readonly publicBaseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.cfg = config.getOrThrow<S3Config>('s3');
    this.client = new S3Client({
      endpoint: this.cfg.endpoint,
      region: this.cfg.region,
      credentials: {
        accessKeyId: this.cfg.accessKey,
        secretAccessKey: this.cfg.secretKey,
      },
      forcePathStyle: this.cfg.forcePathStyle,
    });
    this.publicBaseUrl = `${this.cfg.endpoint.replace(/\/$/, '')}/${this.cfg.bucket}`;
  }

  /** Bucket mavjudligini ta'minlash (boot-da). */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.cfg.bucket }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.cfg.bucket }));
        await this.applyPublicReadPolicy();
        this.logger.log(`Bucket "${this.cfg.bucket}" yaratildi`);
      } catch (err) {
        this.logger.warn(`Bucket "${this.cfg.bucket}" yaratib bo'lmadi: ${(err as Error).message}`);
      }
    }
  }

  async upload(input: UploadInput): Promise<UploadResult> {
    const ext = this.detectExtension(input.contentType, input.originalName);
    const key = `${input.keyPrefix.replace(/\/$/, '')}/${randomUUID()}${ext}`;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.cfg.bucket,
        Key: key,
        Body: input.buffer,
        ContentType: input.contentType,
        ACL: input.acl === 'private' ? undefined : 'public-read',
      }),
    );
    return {
      key,
      url: `${this.publicBaseUrl}/${key}`,
      size: input.buffer.length,
      contentType: input.contentType,
    };
  }

  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.cfg.bucket, Key: key }));
  }

  async getSignedDownloadUrl(key: string, expiresInSeconds: number = 300): Promise<string> {
    const cmd = new GetObjectCommand({ Bucket: this.cfg.bucket, Key: key });
    return getSignedUrl(this.client, cmd, { expiresIn: expiresInSeconds });
  }

  buildPublicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key}`;
  }

  private detectExtension(contentType: string, originalName?: string): string {
    if (originalName) {
      const dot = originalName.lastIndexOf('.');
      if (dot >= 0) return originalName.substring(dot).toLowerCase();
    }
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'application/pdf': '.pdf',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
      'text/csv': '.csv',
    };
    return map[contentType] ?? '';
  }

  private async applyPublicReadPolicy(): Promise<void> {
    const policy = {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'PublicRead',
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${this.cfg.bucket}/*`],
        },
      ],
    };
    try {
      await this.client.send(
        new PutBucketPolicyCommand({
          Bucket: this.cfg.bucket,
          Policy: JSON.stringify(policy),
        }),
      );
    } catch (err) {
      this.logger.warn(`Bucket policy o'rnatib bo'lmadi: ${(err as Error).message}`);
    }
  }
}
