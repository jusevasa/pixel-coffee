import { Module } from '@nestjs/common';
import { GetDeliveryOptionsUseCase } from './application/get-delivery-options.use-case';
import { DeliveryController } from './interface/delivery.controller';

@Module({
  controllers: [DeliveryController],
  providers: [GetDeliveryOptionsUseCase],
})
export class CheckoutModule {}
