import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
import { CreateTransactionPort } from '@/modules/checkout/application/ports/in/create-transaction.port';
import { QuoteTransactionPort } from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { RefreshTransactionPort } from '@/modules/checkout/application/ports/in/refresh-transaction.port';
import { OrderAccess } from '@/modules/checkout/application/ports/out/order-access.port';
import { IdempotencyKey } from '@/modules/checkout/presentation/decorators/idempotency-key.decorator';
import { OrderToken } from '@/modules/checkout/presentation/decorators/order-token.decorator';
import { CreateTransactionRequestDto } from '@/modules/checkout/presentation/dtos/create-transaction.request.dto';
import { CreatedTransactionResponseDto } from '@/modules/checkout/presentation/dtos/created-transaction.response.dto';
import { QuoteRequestDto } from '@/modules/checkout/presentation/dtos/quote.request.dto';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dtos/quote.response.dto';
import { TransactionResponseDto } from '@/modules/checkout/presentation/dtos/transaction.response.dto';
import { QuoteMapper } from '@/modules/checkout/presentation/mappers/quote.mapper';
import { TransactionMapper } from '@/modules/checkout/presentation/mappers/transaction.mapper';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

const MINUTE_IN_MS = 60_000;
const CREATE_LIMIT_PER_MINUTE = 10;
const QUOTE_LIMIT_PER_MINUTE = 30;

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly quoteTransaction: QuoteTransactionPort,
    private readonly createTransaction: CreateTransactionPort,
    private readonly refreshTransaction: RefreshTransactionPort,
    private readonly transactionMapper: TransactionMapper,
    private readonly quoteMapper: QuoteMapper,
    private readonly orderAccess: OrderAccess,
  ) {}

  @Post('quote')
  @HttpCode(200)
  @Throttle({ default: { limit: QUOTE_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ description: 'Cotización del pedido', type: QuoteResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiConflictResponse({
    type: ApiErrorResponse,
    description: 'OUT_OF_STOCK; incluye error.shortages con cada obra sin existencias suficientes',
  })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async quote(@Body() dto: QuoteRequestDto): Promise<QuoteResponseDto> {
    const quote = await this.quoteTransaction.execute(dto);
    return this.quoteMapper.toResponse(unwrapResult(quote));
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
      'Transacción creada o repetida; el estado devuelto puede ser PENDING, APPROVED, DECLINED o ERROR. Incluye accessToken, la credencial para consultarla',
    type: CreatedTransactionResponseDto,
  })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiConflictResponse({
    type: ApiErrorResponse,
    description: 'OUT_OF_STOCK (incluye error.shortages) o CONFLICT',
  })
  @ApiUnprocessableEntityResponse({
    type: ApiErrorResponse,
    description: 'IDEMPOTENCY_CONFLICT',
  })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async create(
    @Body() dto: CreateTransactionRequestDto,
    @IdempotencyKey() key: string,
  ): Promise<CreatedTransactionResponseDto> {
    const details = unwrapResult(
      await this.createTransaction.execute({ ...dto, idempotencyKey: key }),
    );
    return {
      ...this.transactionMapper.toResponse(details),
      accessToken: this.orderAccess.issue(details.transaction.id),
    };
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOkResponse({
    description:
      'Estado actual de la transacción. Exige Authorization: Bearer con el accessToken que devolvió su creación',
    type: TransactionResponseDto,
  })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({
    type: ApiErrorResponse,
    description: 'NOT_FOUND; también cuando falta el accessToken o no corresponde',
  })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @OrderToken() accessToken: string | null,
  ): Promise<TransactionResponseDto> {
    const details = unwrapResult(
      await this.refreshTransaction.execute({ transactionId: id, accessToken }),
    );
    return this.transactionMapper.toResponse(details);
  }
}
