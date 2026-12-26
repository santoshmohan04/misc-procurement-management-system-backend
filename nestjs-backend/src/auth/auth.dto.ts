import { BadRequestException } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Department, Role } from "@prisma/client";
import { z } from "zod";

export const RegisterSchema = z
  .object({
    name: z.string().min(2).max(120),
    nic: z.string().min(5).max(20),
    email: z.string().email().max(255),
    mobile: z.string().min(7).max(32),
    department: z.nativeEnum(Department).default(Department.ONSITE),
    password: z.string().min(8).max(128),
    siteName: z.string().max(120).optional(),
  })
  .strict();

export const AssignRoleSchema = z.object({
  role: z.nativeEnum(Role),
  supplierId: z.string().uuid().nullable().optional(),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceInfo: z.string().max(255).optional(),
});

export const RefreshSchema = z.object({
  refreshToken: z.string().min(16).optional(),
  deviceInfo: z.string().max(255).optional(),
});

export const LogoutSchema = z.object({
  refreshToken: z.string().min(16).optional(),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export function parseWithZod<T extends z.ZodTypeAny>(
  schema: T,
  payload: unknown,
): z.infer<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new BadRequestException({
      message: result.error.issues.map(
        (issue) => `${issue.path.join(".") || "body"}: ${issue.message}`,
      ),
      errorCode: "VALIDATION_ERROR",
    });
  }
  return result.data;
}

export class RegisterDto {
  @ApiProperty({ example: "Jane Doe" })
  name!: string;

  @ApiProperty({ example: "991234567V" })
  nic!: string;

  @ApiProperty({ example: "jane@example.com" })
  email!: string;

  @ApiProperty({ example: "0771234567" })
  mobile!: string;

  @ApiPropertyOptional({ enum: Department, default: Department.ONSITE })
  department?: Department;

  @ApiProperty({ example: "StrongPass@123" })
  password!: string;

  @ApiPropertyOptional({ example: "Colombo Site A" })
  siteName?: string;
}

export class AssignRoleDto {
  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiPropertyOptional({ format: "uuid", nullable: true })
  supplierId?: string | null;
}

export class LoginDto {
  @ApiProperty({ example: "jane@example.com" })
  email!: string;

  @ApiProperty({ example: "StrongPass@123" })
  password!: string;

  @ApiPropertyOptional({ example: "iPhone 16 Pro / iOS 19" })
  deviceInfo?: string;
}

export class RefreshDto {
  @ApiPropertyOptional({
    description: "Required when X-Client-Platform is mobile",
  })
  refreshToken?: string;

  @ApiPropertyOptional({ example: "iPhone 16 Pro / iOS 19" })
  deviceInfo?: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: "jane@example.com" })
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  token!: string;

  @ApiProperty({ example: "NewStrongPass@123" })
  newPassword!: string;
}
