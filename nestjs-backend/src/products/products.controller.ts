import {
  BadRequestException,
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
import { ProductsService } from "./products.service.js";

const CreateProductSchema = z.object({
  itemName: z.string().min(1).max(150),
  title: z.string().min(1).max(200),
  itemBrand: z.string().min(1).max(120),
  imageUrl: z.string().url().optional(),
  imageKey: z.string().max(255).optional(),
  description: z.string().min(1),
  measuringUnit: z.string().min(1).max(32),
  availableQty: z.coerce.number().int().min(0).default(0),
  price: z.union([
    z.number().nonnegative(),
    z.string().regex(/^\d+(\.\d{1,2})?$/),
  ]),
  inStock: z.boolean().optional(),
  supplierId: z.string().uuid().optional(),
});

const UpdateProductSchema = CreateProductSchema.partial();

const ProductQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().max(150).optional(),
  supplierId: z.string().uuid().optional(),
  inStock: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
});

class CreateProductDto {
  @ApiProperty() itemName!: string;
  @ApiProperty() title!: string;
  @ApiProperty() itemBrand!: string;
  @ApiPropertyOptional() imageUrl?: string;
  @ApiPropertyOptional() imageKey?: string;
  @ApiProperty() description!: string;
  @ApiProperty() measuringUnit!: string;
  @ApiProperty() availableQty!: number;
  @ApiProperty({ example: "1250.00" }) price!: string;
  @ApiPropertyOptional() inStock?: boolean;
  @ApiPropertyOptional({ format: "uuid" }) supplierId?: string;
}

@ApiTags("Products")
@ApiBearerAuth("bearer")
@Controller("api/v1/products")
export class ProductsController {
  constructor(
    @Inject(ProductsService) private readonly productsService: ProductsService,
  ) {}

  @Post()
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({
    summary: "Create product (uses imageUrl/imageKey from presign)",
  })
  @ApiBody({ type: CreateProductDto })
  create(@Body() body: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.productsService.create(
      parseWithZod(CreateProductSchema, body),
      user,
    );
  }

  @Get()
  @ApiOperation({ summary: "List products with pagination and filters" })
  findAll(@Query() query: unknown, @CurrentUser() user: AuthenticatedUser) {
    const parsed = parseWithZod(ProductQuerySchema, query);
    if (user.role === Role.SUPPLIER && user.supplierId) {
      parsed.supplierId = user.supplierId;
    }
    return this.productsService.findAll(parsed);
  }

  @Get("supplier")
  @ApiOperation({ summary: "Get products scoped to authenticated supplier" })
  findForSupplier(@CurrentUser() user: AuthenticatedUser) {
    if (!user.supplierId) {
      throw new BadRequestException("Current user has no linked supplierId.");
    }
    return this.productsService.findForSupplier(user.supplierId);
  }

  @Put(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({ summary: "Update product" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.productsService.update(
      id,
      parseWithZod(UpdateProductSchema, body),
      user,
    );
  }

  @Delete(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({ summary: "Soft delete product" })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.productsService.softDelete(id, user);
  }
}
