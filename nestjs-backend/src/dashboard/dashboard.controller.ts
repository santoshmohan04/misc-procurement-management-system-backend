import { Controller, Get, Inject } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import type { AuthenticatedUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { Roles } from "../auth/decorators/roles.decorator.js";
import { DashboardService } from "./dashboard.service.js";

@ApiTags("Dashboard")
@ApiBearerAuth("bearer")
@Controller("api/v1/dashboard")
export class DashboardController {
  constructor(
    @Inject(DashboardService)
    private readonly dashboardService: DashboardService,
  ) {}

  @Get()
  @Roles(Role.SITE_MANAGER, Role.PROCUREMENT, Role.SENIOR, Role.SUPPLIER)
  @ApiOperation({
    summary: "Role-aware KPIs, delivery stats, and time-series aggregations",
  })
  getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getStats(user);
  }
}
