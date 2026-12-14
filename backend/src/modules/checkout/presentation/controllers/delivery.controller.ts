import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  GET_DELIVERY_OPTIONS_PORT,
  GetDeliveryOptionsPort,
} from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { DeliveryOptionsResponseDto } from '@/modules/checkout/presentation/dto/delivery-options.response.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

@ApiTags('delivery')
@Controller('delivery')
export class DeliveryController {
  constructor(
    @Inject(GET_DELIVERY_OPTIONS_PORT) private readonly getDeliveryOptions: GetDeliveryOptionsPort,
  ) {}

  @Get('cities')
  @ApiOkResponse({ type: DeliveryOptionsResponseDto })
  async cities(): Promise<DeliveryOptionsResponseDto> {
    const options = unwrapResult(await this.getDeliveryOptions.execute());
    return {
      baseFeeInCents: options.baseFeeInCents,
      cities: options.cities.map((c) => ({
        code: c.code,
        name: c.name,
        deliveryFeeInCents: c.deliveryFeeInCents,
      })),
    };
  }
}
