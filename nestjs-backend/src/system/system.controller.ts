import { Controller, Get, Header, Inject } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../auth/decorators/public.decorator.js";
import { RawResponse } from "../common/decorators/raw-response.decorator.js";
import { SystemService } from "./system.service.js";

@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller()
export class SystemController {
  constructor(
    @Inject(SystemService) private readonly systemService: SystemService,
  ) {}

  @Get()
  @RawResponse()
  @Header("Content-Type", "text/html; charset=utf-8")
  async getStatusPage(): Promise<string> {
    return this.systemService.getStatusPageHtml();
  }

  @Get("changelog")
  @RawResponse()
  @Header("Content-Type", "text/html; charset=utf-8")
  getChangelog(): string {
    return this.systemService.getChangelogHtml();
  }

  @Get("auth-guide")
  @RawResponse()
  @Header("Content-Type", "text/html; charset=utf-8")
  getAuthGuide(): string {
    return this.systemService.getAuthGuideHtml();
  }
}
