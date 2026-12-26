import { Body, Controller, Inject, Post } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from "@nestjs/swagger";
import { z } from "zod";
import { parseWithZod } from "../auth/auth.dto.js";
import { UploadsService } from "./uploads.service.js";

const PresignSchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z
    .string()
    .regex(/^(image\/(png|jpeg|webp|gif)|application\/pdf)$/),
  folder: z.enum(["products", "pod"]).default("products"),
});

class PresignDto {
  @ApiProperty({ example: "cement-bag.png" })
  fileName!: string;

  @ApiProperty({ example: "image/png" })
  contentType!: string;

  @ApiProperty({ enum: ["products", "pod"], default: "products" })
  folder?: "products" | "pod";
}

@ApiTags("Uploads")
@ApiBearerAuth("bearer")
@Controller("api/v1/uploads")
export class UploadsController {
  constructor(
    @Inject(UploadsService) private readonly uploadsService: UploadsService,
  ) {}

  @Post("presign")
  @ApiOperation({
    summary:
      "Generate a presigned MinIO/S3 PUT URL (replaces 50MB base64 payloads)",
  })
  @ApiBody({ type: PresignDto })
  async presign(@Body() body: unknown) {
    const input = parseWithZod(PresignSchema, body);
    return this.uploadsService.createPresignedPutUrl(input);
  }
}
