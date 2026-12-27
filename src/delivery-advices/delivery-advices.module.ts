import { Module } from "@nestjs/common";
import { DeliveryAdvicesController } from "./delivery-advices.controller.js";
import { DeliveryAdvicesService } from "./delivery-advices.service.js";

@Module({
  controllers: [DeliveryAdvicesController],
  providers: [DeliveryAdvicesService],
  exports: [DeliveryAdvicesService],
})
export class DeliveryAdvicesModule {}
