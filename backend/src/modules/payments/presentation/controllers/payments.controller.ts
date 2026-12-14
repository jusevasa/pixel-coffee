import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  GET_ACCEPTANCE_TOKENS_PORT,
  GetAcceptanceTokensPort,
} from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import {
  GET_PAYMENT_CONFIG_PORT,
  GetPaymentConfigPort,
} from '@/modules/payments/application/ports/in/get-payment-config.port';
import { AcceptanceTokensResponseDto } from '@/modules/payments/presentation/dto/acceptance-tokens.response.dto';
import { PaymentConfigResponseDto } from '@/modules/payments/presentation/dto/payment-config.response.dto';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

const MINUTE_IN_MS = 60_000;
const ACCEPTANCE_TOKENS_LIMIT_PER_MINUTE = 20;
const PAYMENT_CONFIG_LIMIT_PER_MINUTE = 20;

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(GET_ACCEPTANCE_TOKENS_PORT)
    private readonly getAcceptanceTokens: GetAcceptanceTokensPort,
    @Inject(GET_PAYMENT_CONFIG_PORT) private readonly getPaymentConfig: GetPaymentConfigPort,
  ) {}

  @Get('acceptance-tokens')
  @Throttle({ default: { limit: ACCEPTANCE_TOKENS_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ type: AcceptanceTokensResponseDto })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse })
  async acceptanceTokens(): Promise<AcceptanceTokensResponseDto> {
    const tokens = unwrapResult(await this.getAcceptanceTokens.execute());
    return {
      acceptanceToken: tokens.acceptanceToken,
      acceptancePermalink: tokens.acceptancePermalink,
      personalAuthToken: tokens.personalAuthToken,
      personalAuthPermalink: tokens.personalAuthPermalink,
    };
  }

  @Get('config')
  @Throttle({ default: { limit: PAYMENT_CONFIG_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({
    description: 'Pasarela activa y la configuración pública que su tokenización necesita',
    type: PaymentConfigResponseDto,
  })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse })
  async paymentConfig(): Promise<PaymentConfigResponseDto> {
    const config = unwrapResult(await this.getPaymentConfig.execute());
    return { provider: config.provider, displayName: config.displayName, client: config.client };
  }
}
