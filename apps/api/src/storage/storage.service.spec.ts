import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mockClient } from 'aws-sdk-client-mock';
import { StorageService } from './storage.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('http://localhost:9000/vuon-quyen-media/signed-put'),
}));

describe('StorageService (Unit + S3 Mock)', () => {
  const s3Mock = mockClient(S3Client);
  let service: StorageService;

  beforeEach(() => {
    s3Mock.reset();
    s3Mock.on(PutObjectCommand).resolves({});
    const config = new ConfigService({
      S3_ENDPOINT: 'http://localhost:9000',
      S3_PUBLIC_ENDPOINT: 'http://localhost:9000',
      S3_BUCKET: 'vuon-quyen-media',
      S3_REGION: 'auto',
      S3_ACCESS_KEY_ID: 'minioadmin',
      S3_SECRET_ACCESS_KEY: 'minioadmin123',
      S3_FORCE_PATH_STYLE: 'true',
    });
    service = new StorageService(config);
  });

  it('cấp Presigned PUT URL hợp lệ cho file audio MP3 dưới 5MB', async () => {
    const res = await service.createPresignedUpload({
      mediaType: 'audio',
      contentType: 'audio/mpeg',
      fileSizeBytes: 120_000,
      fileName: 'cau-1.mp3',
    });

    expect(res.uploadUrl).toContain('signed-put');
    expect(res.storageKey).toMatch(/^audios\/\d+-.+\.mp3$/);
    expect(res.publicUrl).toContain('/vuon-quyen-media/audios/');
  });

  it('trả publicUrl không lặp tên bucket khi dùng Cloudflare R2 (pub-*.r2.dev)', async () => {
    const r2Config = new ConfigService({
      S3_ENDPOINT: 'https://abc123.r2.cloudflarestorage.com',
      S3_PUBLIC_ENDPOINT: 'https://pub-demo123.r2.dev',
      S3_BUCKET: 'vuon-quyen-media',
      S3_REGION: 'auto',
      S3_ACCESS_KEY_ID: 'r2key',
      S3_SECRET_ACCESS_KEY: 'r2secret',
    });
    const r2Service = new StorageService(r2Config);
    const res = await r2Service.createPresignedUpload({
      mediaType: 'image',
      contentType: 'image/webp',
      fileSizeBytes: 50_000,
      fileName: 'hinh-1.webp',
    });

    expect(res.publicUrl).toMatch(/^https:\/\/pub-demo123\.r2\.dev\/images\/\d+-.+\.webp$/);
  });

  it('từ chối ảnh vượt quá 2MB', async () => {
    await expect(
      service.createPresignedUpload({
        mediaType: 'image',
        contentType: 'image/png',
        fileSizeBytes: 3 * 1024 * 1024,
        fileName: 'big.png',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('từ chối định dạng MIME không nằm trong danh sách cho phép', async () => {
    await expect(
      service.createPresignedUpload({
        mediaType: 'image',
        contentType: 'application/javascript',
        fileSizeBytes: 500,
        fileName: 'evil.js',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
