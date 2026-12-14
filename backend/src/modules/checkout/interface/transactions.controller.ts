import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { CreateTransactionUseCase } from '@/modules/checkout/application/create-transaction.use-case';
import { GetTransactionUseCase } from '@/modules/checkout/application/get-transaction.use-case';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/quote-transaction.use-case';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';
import { CreateTransactionDto, QuoteDto } from './dto';
import { IdempotencyKey } from './idempotency-key.decorator';
import {
  QuoteView,
  TransactionView,
  toQuoteView,
  toTransactionView,
} from './transaction.presenter';

const MINUTE_IN_MS = 60_000;
const CREATE_LIMIT_PER_MINUTE = 10;
const QUOTE_LIMIT_PER_MINUTE = 30;

const QUOTE_EXAMPLE = {
  productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
  quantity: 2,
  cityCode: 'BOG',
  cityName: 'Bogotá',
  unitPriceInCents: 9000000,
  subtotalInCents: 18000000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 800000,
  totalInCents: 19100000,
  currency: 'COP',
  available: 7,
};

const TRANSACTION_EXAMPLE = {
  id: '5d0c7b1e-3c1f-4a55-8a4e-9f0f6f7a2b10',
  reference: 'PC-000001-3F9A1C',
  status: 'APPROVED',
  statusMessage: null,
  needsReview: false,
  product: {
    id: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11',
    slug: 'tinto-espacial',
    name: 'Tinto espacial',
    imageUrl: '/media/products/tinto-espacial.v1.webp',
    stock: 6,
    editionSize: 10,
  },
  quantity: 1,
  amounts: {
    unitPriceInCents: 9000000,
    subtotalInCents: 9000000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 800000,
    totalInCents: 10100000,
    currency: 'COP',
  },
  card: { brand: 'VISA', last4: '4242', installments: 1 },
  customer: { maskedEmail: 'l***@correo.com', fullName: 'Laura Gómez' },
  delivery: {
    cityCode: 'BOG',
    cityName: 'Bogotá',
    addressLine: 'Calle 1 # 2-3',
    addressDetail: 'Apto 401',
    status: 'ASSIGNED',
  },
  assignedCopies: [4],
  wompiTransactionId: '1234-1234567890-12345',
  reservationExpiresAt: '2026-12-13T10:15:00.000Z',
  createdAt: '2026-12-13T10:00:00.000Z',
  finalizedAt: '2026-12-13T10:01:00.000Z',
};

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly quoteTransaction: QuoteTransactionUseCase,
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Post('quote')
  @HttpCode(200)
  @Throttle({ default: { limit: QUOTE_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ description: 'Cotización del pedido', schema: { example: QUOTE_EXAMPLE } })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorResponse, description: 'OUT_OF_STOCK' })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async quote(@Body() dto: QuoteDto): Promise<QuoteView> {
    return toQuoteView(unwrapResult(await this.quoteTransaction.execute(dto)));
  }

  @Post()
  @Throttle({ default: { limit: CREATE_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'uuid v4; repetir la misma clave con la misma compra devuelve la misma transacción; los tokens de aceptación pueden ser nuevos',
  })
  @ApiCreatedResponse({
    description:
      'Transacción creada o repetida; el estado devuelto puede ser PENDING, APPROVED, DECLINED o ERROR',
    schema: { example: TRANSACTION_EXAMPLE },
  })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorResponse, description: 'OUT_OF_STOCK o CONFLICT' })
  @ApiUnprocessableEntityResponse({
    type: ApiErrorResponse,
    description: 'IDEMPOTENCY_CONFLICT',
  })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async create(
    @Body() dto: CreateTransactionDto,
    @IdempotencyKey() key: string,
  ): Promise<TransactionView> {
    const details = unwrapResult(await this.createTransaction.execute(dto, key));
    return toTransactionView(details, this.config.mediaBaseUrl);
  }

  @Get(':id')
  @ApiOkResponse({
    description: 'Estado actual de la transacción',
    schema: { example: TRANSACTION_EXAMPLE },
  })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<TransactionView> {
    const details = unwrapResult(await this.getTransaction.execute(id));
    return toTransactionView(details, this.config.mediaBaseUrl);
  }
}
