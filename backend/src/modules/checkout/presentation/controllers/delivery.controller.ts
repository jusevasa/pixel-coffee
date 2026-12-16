import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GetDeliveryOptionsPort } from '@/modules/checkout/application/ports/in/get-delivery-options.port';
import { DeliveryOptionsResponseDto } from '@/modules/checkout/presentation/dtos/delivery-options.response.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

@ApiTags('delivery')
@Controller('delivery')
export class DeliveryController {
  constructor(private readonly getDeliveryOptions: GetDeliveryOptionsPort) {}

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
