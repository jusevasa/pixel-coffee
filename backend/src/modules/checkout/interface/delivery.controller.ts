import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { GetDeliveryOptionsUseCase } from '@/modules/checkout/application/get-delivery-options.use-case';

export class CityView {
  @ApiProperty({ example: 'BOG' }) code!: string;
  @ApiProperty({ example: 'Bogotá' }) name!: string;
  @ApiProperty({ example: 800000, description: 'Costo de envío en centavos de COP' })
  deliveryFeeInCents!: number;
}

export class DeliveryOptionsView {
  @ApiProperty({ example: 300000, description: 'Tarifa base en centavos de COP' })
  baseFeeInCents!: number;
  @ApiProperty({ type: [CityView] }) cities!: CityView[];
}

@ApiTags('delivery')
@Controller('delivery')
export class DeliveryController {
  constructor(private readonly getDeliveryOptions: GetDeliveryOptionsUseCase) {}

  @Get('cities')
  @ApiOkResponse({ type: DeliveryOptionsView })
  cities(): DeliveryOptionsView {
    const result = this.getDeliveryOptions.execute();
    if (!result.ok) throw new Error('unreachable');
    return {
      baseFeeInCents: result.value.baseFeeInCents,
      cities: result.value.cities.map((c) => ({
        code: c.code,
        name: c.name,
        deliveryFeeInCents: c.deliveryFeeInCents,
      })),
    };
  }
}
