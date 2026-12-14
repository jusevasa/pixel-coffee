import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GetAcceptanceTokensUseCase } from '@/modules/payments/application/get-acceptance-tokens.use-case';
import { GetTokenizationKeyUseCase } from '@/modules/payments/application/get-tokenization-key.use-case';
import { ApiErrorResponse } from '@/shared/http/api-error.dto';
import { unwrapResult } from '@/shared/http/result-to-http';

export class AcceptanceTokensView {
  @ApiProperty({ example: 'eyJhbGciOi...' }) acceptanceToken!: string;
  @ApiProperty({ example: 'https://wompi.com/assets/downloadble/reglamento.pdf' })
  acceptancePermalink!: string;
  @ApiProperty({ example: 'eyJhbGciOi...' }) personalAuthToken!: string;
  @ApiProperty({ example: 'https://wompi.com/assets/downloadble/politica.pdf' })
  personalAuthPermalink!: string;
}

export class TokenizationKeyView {
  @ApiProperty({ example: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBg...\n-----END PUBLIC KEY-----' })
  publicKey!: string;
}

const MINUTE_IN_MS = 60_000;
const ACCEPTANCE_TOKENS_LIMIT_PER_MINUTE = 20;
const TOKENIZATION_KEY_LIMIT_PER_MINUTE = 20;

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly getAcceptanceTokens: GetAcceptanceTokensUseCase,
    private readonly getTokenizationKey: GetTokenizationKeyUseCase,
  ) {}

  @Get('acceptance-tokens')
  @Throttle({ default: { limit: ACCEPTANCE_TOKENS_LIMIT_PER_MINUTE, ttl: MINUTE_IN_MS } })
  @ApiOkResponse({ type: AcceptanceTokensView })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse })
  async acceptanceTokens(): Promise<AcceptanceTokensView> {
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
  @ApiOkResponse({ type: TokenizationKeyView })
  @ApiResponse({ status: 429, type: ApiErrorResponse, description: 'RATE_LIMITED' })
  @ApiResponse({ status: 502, type: ApiErrorResponse })
  async tokenizationKey(): Promise<TokenizationKeyView> {
    const publicKey = unwrapResult(await this.getTokenizationKey.execute());
    return { publicKey };
  }
}
