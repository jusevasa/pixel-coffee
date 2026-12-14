import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  GET_ACCEPTANCE_TOKENS_PORT,
  GetAcceptanceTokensPort,
} from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import {
  GET_TOKENIZATION_KEY_PORT,
  GetTokenizationKeyPort,
} from '@/modules/payments/application/ports/in/get-tokenization-key.port';
import { AcceptanceTokensResponseDto } from '@/modules/payments/presentation/dto/acceptance-tokens.response.dto';
import { TokenizationKeyResponseDto } from '@/modules/payments/presentation/dto/tokenization-key.response.dto';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/unwrap-result';

const MINUTE_IN_MS = 60_000;
const ACCEPTANCE_TOKENS_LIMIT_PER_MINUTE = 20;
const TOKENIZATION_KEY_LIMIT_PER_MINUTE = 20;

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(GET_ACCEPTANCE_TOKENS_PORT)
    private readonly getAcceptanceTokens: GetAcceptanceTokensPort,
    @Inject(GET_TOKENIZATION_KEY_PORT) private readonly getTokenizationKey: GetTokenizationKeyPort,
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

  @Get('tokenization-key')
  @Throttle({ default: { limit: TOKENIZATION_KEY_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ type: TokenizationKeyResponseDto })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse })
  async tokenizationKey(): Promise<TokenizationKeyResponseDto> {
    const publicKey = unwrapResult(await this.getTokenizationKey.execute());
    return { publicKey };
  }
}
