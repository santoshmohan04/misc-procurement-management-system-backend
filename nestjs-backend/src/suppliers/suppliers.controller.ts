import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { Role } from "@prisma/client";
import { z } from "zod";
import { parseWithZod } from "../auth/auth.dto.js";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { Roles } from "../auth/decorators/roles.decorator.js";
import { assertSupplierOwnership } from "../auth/guards/supplier-ownership.guard.js";
import { SuppliersService } from "./suppliers.service.js";

const CreateSupplierSchema = z.object({
  name: z.string().min(2).max(150),
  mobile: z.string().min(7).max(32),
  email: z.string().email().max(255),
  company: z.string().min(2).max(150),
  address: z.string().min(2),
});

const UpdateSupplierSchema = CreateSupplierSchema.partial();

const SupplierQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().max(150).optional(),
});

class CreateSupplierDto {
  @ApiProperty() name!: string;
  @ApiProperty() mobile!: string;
  @ApiProperty() email!: string;
  @ApiProperty() company!: string;
  @ApiProperty() address!: string;
}

class UpdateSupplierDto {
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional() mobile?: string;
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() company?: string;
  @ApiPropertyOptional() address?: string;
}

@ApiTags("Suppliers")
@ApiBearerAuth("bearer")
@Controller("api/v1/suppliers")
export class SuppliersController {
  constructor(
    @Inject(SuppliersService)
    private readonly suppliersService: SuppliersService,
  ) {}

  @Post()
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Create supplier" })
  @ApiBody({ type: CreateSupplierDto })
  create(@Body() body: unknown) {
    return this.suppliersService.create(
      parseWithZod(CreateSupplierSchema, body),
    );
  }

  @Get()
  @ApiOperation({ summary: "List suppliers with search and pagination" })
  findAll(@Query() query: unknown) {
    return this.suppliersService.findAll(
      parseWithZod(SupplierQuerySchema, query),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: "Get supplier by UUID" })
  findOne(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    assertSupplierOwnership(user, id);
    return this.suppliersService.findOne(id);
  }

  @Put(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Update supplier" })
  @ApiBody({ type: UpdateSupplierDto })
  update(@Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.suppliersService.update(
      id,
      parseWithZod(UpdateSupplierSchema, body),
    );
  }

  @Delete(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Soft delete supplier" })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.suppliersService.softDelete(id);
  }
}
