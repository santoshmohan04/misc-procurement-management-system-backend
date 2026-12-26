import type { Department, Role } from "@prisma/client";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  supplierId: string | null;
}

export interface AuthenticatedUser {
  sub: string;
  email: string;
  role: Role;
  department: Department;
  supplierId: string | null;
}

export interface SessionMetadata {
  deviceInfo?: string;
  ipAddress?: string;
}

export type ClientPlatform = "web" | "mobile";
