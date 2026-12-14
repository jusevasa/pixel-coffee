import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  HANDLE_PAYMENT_EVENT_PORT,
  HandlePaymentEventPort,
} from '@/modules/checkout/application/ports/in/handle-payment-event.port';
import { WebhookAckResponseDto } from '@/modules/checkout/presentation/dto/webhook-ack.response.dto';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

const MINUTE_IN_MS = 60_000;
const WEBHOOK_LIMIT_PER_MINUTE = 60;

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly registry: PaymentGatewayRegistry,
    @Inject(HANDLE_PAYMENT_EVENT_PORT) private readonly handleEvent: HandlePaymentEventPort,
  ) {}

  @Post(':provider')
  @HttpCode(200)
  @Throttle({ default: { limit: WEBHOOK_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiParam({ name: 'provider', description: 'Nombre de la pasarela que envía el evento' })
  @ApiOkResponse({ description: 'Evento recibido', type: WebhookAckResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponse, description: 'UNAUTHORIZED' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiResponse({ status: 502, type: ApiErrorResponse, description: 'GATEWAY_UNAVAILABLE' })
  async receive(
    @Param('provider') provider: string,
    @Body() body: unknown,
    @Headers('x-event-checksum') checksum: string | undefined,
  ): Promise<WebhookAckResponseDto> {
    const verifier = this.registry.verifier(provider);
    if (!verifier) throw new NotFoundException();
    const verified = verifier.verify(body, checksum);
    if (!verified.ok) this.logger.warn(`Rejected ${verifier.provider} webhook: invalid signature`);
    const event = unwrapResult(verified);
    if (event) unwrapResult(await this.handleEvent.execute(event));
    return { received: true };
  }
}
