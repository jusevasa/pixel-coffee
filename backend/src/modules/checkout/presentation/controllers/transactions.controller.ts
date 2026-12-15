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
import {
  CREATE_TRANSACTION_PORT,
  CreateTransactionPort,
} from '@/modules/checkout/application/ports/in/create-transaction.port';
import {
  GET_TRANSACTION_PORT,
  GetTransactionPort,
} from '@/modules/checkout/application/ports/in/get-transaction.port';
import {
  QUOTE_TRANSACTION_PORT,
  QuoteTransactionPort,
} from '@/modules/checkout/application/ports/in/quote-transaction.port';
import { IdempotencyKey } from '@/modules/checkout/presentation/decorators/idempotency-key.decorator';
import { CreateTransactionRequestDto } from '@/modules/checkout/presentation/dto/create-transaction.request.dto';
import { QuoteRequestDto } from '@/modules/checkout/presentation/dto/quote.request.dto';
import { QuoteResponseDto } from '@/modules/checkout/presentation/dto/quote.response.dto';
import { TransactionResponseDto } from '@/modules/checkout/presentation/dto/transaction.response.dto';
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
    @Inject(QUOTE_TRANSACTION_PORT) private readonly quoteTransaction: QuoteTransactionPort,
    @Inject(CREATE_TRANSACTION_PORT) private readonly createTransaction: CreateTransactionPort,
    @Inject(GET_TRANSACTION_PORT) private readonly getTransaction: GetTransactionPort,
    private readonly transactionMapper: TransactionMapper,
    private readonly quoteMapper: QuoteMapper,
  ) {}

  @Post('quote')
  @HttpCode(200)
  @Throttle({ default: { limit: QUOTE_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ description: 'Cotización del pedido', type: QuoteResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorResponse, description: 'OUT_OF_STOCK' })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async quote(@Body() dto: QuoteRequestDto): Promise<QuoteResponseDto> {
    const { productId, quantity, cityCode } = dto;
    const quote = await this.quoteTransaction.execute({
      items: [{ productId, quantity }],
      cityCode,
    });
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
      'Transacción creada o repetida; el estado devuelto puede ser PENDING, APPROVED, DECLINED o ERROR',
    type: TransactionResponseDto,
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
    @Body() dto: CreateTransactionRequestDto,
    @IdempotencyKey() key: string,
  ): Promise<TransactionResponseDto> {
    const { productId, quantity, customer, delivery, payment } = dto;
    const input = { items: [{ productId, quantity }], customer, delivery, payment };
    const details = unwrapResult(
      await this.createTransaction.execute({ input, idempotencyKey: key }),
    );
    return this.transactionMapper.toResponse(details);
  }

  @Get(':id')
  @ApiOkResponse({
    description: 'Estado actual de la transacción',
    type: TransactionResponseDto,
  })
  @ApiBadRequestResponse({ type: ApiErrorResponse, description: 'VALIDATION_ERROR' })
  @ApiNotFoundResponse({ type: ApiErrorResponse, description: 'NOT_FOUND' })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  async detail(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ): Promise<TransactionResponseDto> {
    const details = unwrapResult(await this.getTransaction.execute(id));
    return this.transactionMapper.toResponse(details);
  }
}
