import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import * as path from 'node:path';
import { PresignUploadDto } from './dto/storage.dto';

const ALLOWED_AUDIO_MIME = new Set(['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']);
const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly internalClient: S3Client;
  private readonly signingClient: S3Client;
  private readonly bucket: string;
  private readonly publicEndpoint: string;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('S3_ENDPOINT', 'http://localhost:9000');
    this.publicEndpoint = this.configService
      .get<string>('S3_PUBLIC_ENDPOINT', endpoint)
      .replace(/\/$/, '');
    this.bucket = this.configService.get<string>('S3_BUCKET', 'vuon-quyen-media');

    const isLocalS3 =
      this.publicEndpoint.includes('localhost') || this.publicEndpoint.includes('127.0.0.1');

    // Luôn dùng forcePathStyle: true cho cả RustFS/MinIO local lẫn Cloudflare R2 S3 API (tránh lỗi chứng chỉ TLS wildcard trên R2)
    const sharedConfig = {
      region: this.configService.get<string>('S3_REGION', 'auto'),
      forcePathStyle: true,
      // Tắt tự động gắn x-amz-checksum-crc32=AAAAAA== của AWS SDK v3 để trình duyệt PUT thẳng lên RustFS/MinIO/R2 không bị 400 BadDigest
      requestChecksumCalculation: 'WHEN_REQUIRED' as const,
      responseChecksumValidation: 'WHEN_REQUIRED' as const,
      credentials: {
        accessKeyId: this.configService.get<string>('S3_ACCESS_KEY_ID', 'minioadmin'),
        secretAccessKey: this.configService.get<string>('S3_SECRET_ACCESS_KEY', 'minioadmin123'),
      },
    };

    // internalClient dùng cho các lệnh server-to-S3 trong mạng Docker (vd http://s3:9000)
    this.internalClient = new S3Client({
      ...sharedConfig,
      endpoint,
    });

    // Local Docker ký theo S3_PUBLIC_ENDPOINT (localhost:9000); Cloudflare R2 ký theo S3_ENDPOINT (*.r2.cloudflarestorage.com) vì domain đọc pub-*.r2.dev không nhận lệnh PUT
    this.signingClient = new S3Client({
      ...sharedConfig,
      endpoint: isLocalS3 ? this.publicEndpoint : endpoint,
    });
  }

  /**
   * Tự động bảo đảm bucket + CORS + quyền đọc công khai trên môi trường local Docker (RustFS/MinIO).
   * Trên Production (Cloudflare R2), bucket & CORS được cấu hình sẵn trên Dashboard nên lỗi khởi tạo (nếu có) sẽ bỏ qua an toàn.
   */
  async onModuleInit(): Promise<void> {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      return;
    }
    const isLocalS3 =
      this.publicEndpoint.includes('localhost') || this.publicEndpoint.includes('127.0.0.1');
    if (!isLocalS3) {
      return;
    }

    try {
      await this.internalClient.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.internalClient.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Đã khởi tạo bucket S3 local "${this.bucket}".`);
      } catch (err) {
        this.logger.warn(
          `Không thể tạo bucket S3 local "${this.bucket}": ${err instanceof Error ? err.message : String(err)}`,
        );
        return;
      }
    }

    try {
      await this.internalClient.send(
        new PutBucketCorsCommand({
          Bucket: this.bucket,
          CORSConfiguration: {
            CORSRules: [
              {
                AllowedOrigins: ['*'],
                AllowedMethods: ['GET', 'PUT', 'HEAD'],
                AllowedHeaders: ['*'],
                ExposeHeaders: ['ETag'],
                MaxAgeSeconds: 3600,
              },
            ],
          },
        }),
      );
    } catch (err) {
      this.logger.warn(
        `Bỏ qua cấu hình CORS S3 local: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    try {
      const publicReadPolicy = JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: '*',
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucket}/*`],
          },
        ],
      });
      await this.internalClient.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: publicReadPolicy,
        }),
      );
    } catch (err) {
      this.logger.warn(
        `Bỏ qua cấu hình public-read S3 local: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /**
   * Cấp Presigned PUT URL để trình duyệt upload thẳng lên RustFS/MinIO/R2, tránh tốn RAM của Render.
   */
  async createPresignedUpload(dto: PresignUploadDto) {
    if (dto.mediaType === 'image') {
      if (!ALLOWED_IMAGE_MIME.has(dto.contentType)) {
        throw new BadRequestException('Định dạng ảnh không hỗ trợ (chỉ nhận PNG, JPG, WebP).');
      }
      if (dto.fileSizeBytes > MAX_IMAGE_BYTES) {
        throw new BadRequestException('Ảnh tải lên vượt quá giới hạn 2MB.');
      }
    } else {
      if (!ALLOWED_AUDIO_MIME.has(dto.contentType)) {
        throw new BadRequestException('Định dạng âm thanh không hỗ trợ (chỉ nhận MP3, WAV, OGG).');
      }
      if (dto.fileSizeBytes > MAX_AUDIO_BYTES) {
        throw new BadRequestException('File âm thanh vượt quá giới hạn 5MB.');
      }
    }

    const safeExt = path
      .extname(dto.fileName)
      .toLowerCase()
      .replace(/[^.a-z0-9]/g, '');
    const storageKey = `${dto.mediaType}s/${Date.now()}-${crypto.randomUUID()}${safeExt}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      ContentType: dto.contentType,
      ContentLength: dto.fileSizeBytes,
    });

    const isLocalS3 =
      this.publicEndpoint.includes('localhost') || this.publicEndpoint.includes('127.0.0.1');
    const uploadUrl = await getSignedUrl(this.signingClient, command, { expiresIn: 300 });
    // Local S3 đọc theo đường dẫn /<bucket>/<key>, còn Cloudflare R2 (pub-*.r2.dev / custom domain) đã trỏ thẳng vào bucket gốc
    const publicUrl = isLocalS3
      ? `${this.publicEndpoint}/${this.bucket}/${storageKey}`
      : `${this.publicEndpoint}/${storageKey}`;

    return {
      uploadUrl,
      storageKey,
      publicUrl,
      expiresInSeconds: 300,
    };
  }
}
