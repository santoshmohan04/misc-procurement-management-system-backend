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
  Req,
  Res,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import {
  ApprovalStatus,
  FulfillmentStatus,
  ItemAvailability,
  Role,
} from "@prisma/client";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { parseWithZod } from "../auth/auth.dto.js";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { Roles } from "../auth/decorators/roles.decorator.js";
import { RawResponse } from "../common/decorators/raw-response.decorator.js";
import { OrdersService } from "./orders.service.js";

const CreateOrderSchema = z.object({
  orderType: z.string().min(1).max(64),
  description: z.string().min(1),
  requiredDate: z.coerce.date(),
  supplierId: z.string().uuid(),
  deliveryAddress: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        qtyRequested: z.coerce.number().int().positive(),
      }),
    )
    .min(1),
});

const UpdateOrderSchema = z.object({
  approval: z.nativeEnum(ApprovalStatus).optional(),
  status: z.nativeEnum(FulfillmentStatus).optional(),
  rejectionNote: z.string().optional(),
  requiredDate: z.coerce.date().optional(),
  deliveryAddress: z.string().optional(),
  deliveredDate: z.coerce.date().optional(),
  isReceiptPrinted: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        qtyAvailable: z.coerce.number().int().min(0).optional(),
        qtyDelivered: z.coerce.number().int().min(0).optional(),
        availability: z.nativeEnum(ItemAvailability).optional(),
      }),
    )
    .optional(),
});

const BulkUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
  update: z
    .object({
      approval: z.nativeEnum(ApprovalStatus).optional(),
      status: z.nativeEnum(FulfillmentStatus).optional(),
      rejectionNote: z.string().optional(),
      isReceiptPrinted: z.boolean().optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
      message: "At least one update field is required.",
    }),
});

const OrderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  cursor: z.string().uuid().optional(),
  search: z.string().max(150).optional(),
  approval: z.nativeEnum(ApprovalStatus).optional(),
  status: z.nativeEnum(FulfillmentStatus).optional(),
  orderType: z.string().max(64).optional(),
  supplierId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

class CreateOrderDto {
  @ApiProperty({ example: "MATERIALS" }) orderType!: string;
  @ApiProperty() description!: string;
  @ApiProperty() requiredDate!: string;
  @ApiProperty({ format: "uuid" }) supplierId!: string;
  @ApiProperty() deliveryAddress!: string;
  @ApiProperty({ type: "array" }) items!: unknown[];
}

class BulkUpdateOrdersDto {
  @ApiProperty({ type: [String] }) ids!: string[];
  @ApiPropertyOptional() update!: Record<string, unknown>;
}

@ApiTags("Orders")
@ApiBearerAuth("bearer")
@Controller("api/v1/orders")
export class OrdersController {
  constructor(
    @Inject(OrdersService) private readonly ordersService: OrdersService,
  ) {}

  @Post()
  @ApiOperation({
    summary: "Create order with transactional order_items price snapshots",
  })
  @ApiBody({ type: CreateOrderDto })
  create(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    return this.ordersService.create(
      parseWithZod(CreateOrderSchema, body),
      user,
      String(req.id ?? ""),
    );
  }

  @Post("bulk-update")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Bulk update orders in a transaction" })
  @ApiBody({ type: BulkUpdateOrdersDto })
  bulkUpdate(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    const parsed = parseWithZod(BulkUpdateSchema, body);
    return this.ordersService.bulkUpdate(
      parsed.ids,
      parsed.update,
      user,
      String(req.id ?? ""),
    );
  }

  @Get()
  @ApiOperation({
    summary:
      "List orders with offset/cursor pagination and multi-facet filters",
  })
  findAll(@Query() query: unknown, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findAll(
      parseWithZod(OrderQuerySchema, query),
      user,
    );
  }

  @Get("manager")
  @ApiOperation({ summary: "List orders created by logged-in manager" })
  findForManager(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const parsed = parseWithZod(OrderQuerySchema, query);
    return this.ordersService.findAll({ ...parsed, managerId: user.sub }, user);
  }

  @Get("supplier")
  @ApiOperation({ summary: "List orders assigned to logged-in supplier" })
  findForSupplier(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!user.supplierId) {
      throw new BadRequestException("Current user has no linked supplierId.");
    }
    const parsed = parseWithZod(OrderQuerySchema, query);
    return this.ordersService.findAll(
      { ...parsed, supplierId: user.supplierId },
      user,
    );
  }

  @Get(":id")
  @ApiOperation({ summary: "Get single order by UUID" })
  findOne(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ordersService.findOne(id, user);
  }

  @Get(":id/timeline")
  @ApiOperation({
    summary: "Get chronological audit_logs timeline for an order",
  })
  getTimeline(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ordersService.getTimeline(id, user);
  }

  @Get(":id/po-pdf")
  @RawResponse()
  @ApiOperation({ summary: "Export Purchase Order as PDF" })
  async exportPoPdf(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: FastifyReply,
  ) {
    const { buffer, filename } =
      await this.ordersService.generatePurchaseOrderPdf(id, user);
    res
      .header("Content-Type", "application/pdf")
      .header("Content-Disposition", `attachment; filename="${filename}"`)
      .send(buffer);
  }

  @Put(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({
    summary: "Update order approval, status, or item quantities",
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    return this.ordersService.update(
      id,
      parseWithZod(UpdateOrderSchema, body),
      user,
      String(req.id ?? ""),
    );
  }

  @Delete(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Delete order" })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    return this.ordersService.remove(id, user, String(req.id ?? ""));
  }
}
