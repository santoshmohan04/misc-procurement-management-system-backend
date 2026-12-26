import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { EnvConfig } from "../config/env.js";

export interface PresignUploadInput {
  fileName: string;
  contentType: string;
  folder: "products" | "pod";
}

@Injectable()
export class UploadsService {
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly endpoint: string;

  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
  ) {
    this.endpoint = this.config.get("MINIO_ENDPOINT", { infer: true });
    this.bucket = this.config.get("MINIO_BUCKET", { infer: true });
    this.s3 = new S3Client({
      region: "us-east-1",
      endpoint: this.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: this.config.get("MINIO_ACCESS_KEY", { infer: true }),
        secretAccessKey: this.config.get("MINIO_SECRET_KEY", { infer: true }),
      },
    });
  }

  async createPresignedPutUrl(input: PresignUploadInput) {
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const imageKey = `${input.folder}/${randomUUID()}-${safeName}`;
    const expiresIn = 900;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: imageKey,
      ContentType: input.contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn });
    const imageUrl = `${this.endpoint}/${this.bucket}/${imageKey}`;

    return {
      uploadUrl,
      imageKey,
      imageUrl,
      expiresIn,
    };
  }
}
