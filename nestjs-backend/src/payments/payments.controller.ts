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
import { PaymentStatus, PaymentType, Role } from "@prisma/client";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { parseWithZod } from "../auth/auth.dto.js";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { Roles } from "../auth/decorators/roles.decorator.js";
import { RawResponse } from "../common/decorators/raw-response.decorator.js";
import { PaymentsService } from "./payments.service.js";

const CreatePaymentSchema = z.object({
  paymentName: z.string().min(1).max(180),
  paymentType: z.nativeEnum(PaymentType),
  paymentAmount: z.union([
    z.number().nonnegative(),
    z.string().regex(/^\d+(\.\d{1,2})?$/),
  ]),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  orderId: z.string().uuid().optional(),
});

const UpdatePaymentSchema = CreatePaymentSchema.omit({
  orderId: true,
}).partial();

const PaymentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
});

class CreatePaymentDto {
  @ApiProperty() paymentName!: string;
  @ApiProperty({ enum: PaymentType }) paymentType!: PaymentType;
  @ApiProperty({ example: "15000.00" }) paymentAmount!: string;
  @ApiPropertyOptional({ enum: PaymentStatus }) paymentStatus?: PaymentStatus;
  @ApiPropertyOptional({ format: "uuid" }) orderId?: string;
}

@ApiTags("Payments")
@ApiBearerAuth("bearer")
@Controller("api/v1/payments")
export class PaymentsController {
  constructor(
    @Inject(PaymentsService) private readonly paymentsService: PaymentsService,
  ) {}

  @Post()
  @ApiOperation({ summary: "Create payment" })
  @ApiBody({ type: CreatePaymentDto })
  create(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    return this.paymentsService.create(
      parseWithZod(CreatePaymentSchema, body),
      user,
      String(req.id ?? ""),
    );
  }

  @Get()
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "List all payments" })
  findAll(@Query() query: unknown) {
    return this.paymentsService.findAll(
      parseWithZod(PaymentQuerySchema, query),
    );
  }

  @Get("manager")
  @ApiOperation({ summary: "List payments for logged-in manager" })
  findForManager(
    @Query() query: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const parsed = parseWithZod(PaymentQuerySchema, query);
    return this.paymentsService.findAll({ ...parsed, managerId: user.sub });
  }

  @Get("export.csv")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @RawResponse()
  @ApiOperation({ summary: "Export payments as CSV" })
  async exportCsv(@Res() res: FastifyReply) {
    const csv = await this.paymentsService.exportCsv();
    res
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="payments.csv"')
      .send(csv);
  }

  @Get(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Get payment by UUID" })
  findOne(@Param("id", ParseUUIDPipe) id: string) {
    return this.paymentsService.findOne(id);
  }

  @Put(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Update payment" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
  ) {
    return this.paymentsService.update(
      id,
      parseWithZod(UpdatePaymentSchema, body),
      user,
      String(req.id ?? ""),
    );
  }

  @Delete(":id")
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR)
  @ApiOperation({ summary: "Delete payment" })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.paymentsService.remove(id);
  }
}
