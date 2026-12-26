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
import { DeliveryAdvicesService } from "./delivery-advices.service.js";

const CreateDeliveryAdviceSchema = z.object({
  orderId: z.string().uuid(),
  supplierId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  deliveryItems: z.string().min(1),
  deliveredDate: z.coerce.date(),
  quantity: z.coerce.number().int().positive(),
  description: z.string().min(1),
  unitPrice: z.union([
    z.number().nonnegative(),
    z.string().regex(/^\d+(\.\d{1,2})?$/),
  ]),
  podFileUrl: z.string().url().optional(),
  podFileKey: z.string().max(255).optional(),
});

const UpdateDeliveryAdviceSchema = CreateDeliveryAdviceSchema.omit({
  orderId: true,
  supplierId: true,
  managerId: true,
}).partial();

const DeliveryAdviceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  supplierId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
});

class CreateDeliveryAdviceDto {
  @ApiProperty({ format: "uuid" }) orderId!: string;
  @ApiProperty() deliveryItems!: string;
  @ApiProperty() deliveredDate!: string;
  @ApiProperty() quantity!: number;
  @ApiProperty() description!: string;
  @ApiProperty({ example: "250.00" }) unitPrice!: string;
  @ApiPropertyOptional() podFileUrl?: string;
  @ApiPropertyOptional() podFileKey?: string;
}

@ApiTags("Delivery Advices")
@ApiBearerAuth("bearer")
@Controller("api/v1/delivery-advices")
export class DeliveryAdvicesController {
  constructor(
    @Inject(DeliveryAdvicesService)
    private readonly deliveryAdvicesService: DeliveryAdvicesService,
  ) {}

  @Post()
  @ApiOperation({
    summary:
      "Create delivery advice with optional Proof-of-Delivery attachment",
  })
  @ApiBody({ type: CreateDeliveryAdviceDto })
  create(@Body() body: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.deliveryAdvicesService.create(
      parseWithZod(CreateDeliveryAdviceSchema, body),
      user,
    );
  }

  @Get()
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({ summary: "List delivery advices" })
  findAll(@Query() query: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.deliveryAdvicesService.findAll(
      parseWithZod(DeliveryAdviceQuerySchema, query),
      user,
    );
  }

  @Get("manager")
  @ApiOperation({ summary: "List delivery advices for logged-in manager" })
  findForManager(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const parsed = parseWithZod(DeliveryAdviceQuerySchema, query);
    return this.deliveryAdvicesService.findAll(
      { ...parsed, managerId: user.sub },
      user,
    );
  }

  @Get("supplier")
  @ApiOperation({ summary: "List delivery advices for logged-in supplier" })
  findForSupplier(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!user.supplierId) {
      throw new BadRequestException("Current user has no linked supplierId.");
    }
    const parsed = parseWithZod(DeliveryAdviceQuerySchema, query);
    return this.deliveryAdvicesService.findAll(
      { ...parsed, supplierId: user.supplierId },
      user,
    );
  }

  @Put(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({ summary: "Update delivery advice or attach POD metadata" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.deliveryAdvicesService.update(
      id,
      parseWithZod(UpdateDeliveryAdviceSchema, body),
      user,
    );
  }

  @Delete(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Delete delivery advice" })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.deliveryAdvicesService.remove(id);
  }
}
