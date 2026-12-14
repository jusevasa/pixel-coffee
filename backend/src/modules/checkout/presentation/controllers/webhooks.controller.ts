import { Body, Controller, Headers, HttpCode, Inject, Logger, Post } from '@nestjs/common';
import { ApiOkResponse, ApiResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  HANDLE_PAYMENT_EVENT_PORT,
  HandlePaymentEventPort,
} from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import { WebhookAckResponseDto } from '@/modules/checkout/presentation/dto/webhook-ack.response.dto';
import {
  PAYMENT_EVENT_VERIFIER,
  PaymentEventVerifier,
} from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

const MINUTE_IN_MS = 60_000;
const WEBHOOK_LIMIT_PER_MINUTE = 60;

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    @Inject(PAYMENT_EVENT_VERIFIER) private readonly verifier: PaymentEventVerifier,
    @Inject(HANDLE_PAYMENT_EVENT_PORT) private readonly handleEvent: HandlePaymentEventPort,
  ) {}

  @Post('wompi')
  @HttpCode(200)
  @Throttle({ default: { limit: WEBHOOK_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ description: 'Evento recibido', type: WebhookAckResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponse, description: 'UNAUTHORIZED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse, description: 'GATEWAY_UNAVAILABLE' })
  async wompi(
    @Body() body: unknown,
    @Headers('x-event-checksum') checksum: string | undefined,
  ): Promise<WebhookAckResponseDto> {
    const verified = this.verifier.verify(body, checksum);
    if (!verified.ok) this.logger.warn('Rejected Wompi webhook: invalid signature');
    const event = unwrapResult(verified);
    if (event) unwrapResult(await this.handleEvent.execute(event));
    return { received: true };
  }
}
