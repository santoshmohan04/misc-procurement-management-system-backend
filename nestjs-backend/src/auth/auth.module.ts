import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { RolesGuard } from "./guards/roles.guard.js";
import { SupplierOwnershipGuard } from "./guards/supplier-ownership.guard.js";

@Module({
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RolesGuard, SupplierOwnershipGuard],
  exports: [AuthService, JwtAuthGuard, RolesGuard, SupplierOwnershipGuard],
})
export class AuthModule {}
