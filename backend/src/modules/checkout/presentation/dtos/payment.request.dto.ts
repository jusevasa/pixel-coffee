import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import {
  CARD_TOKEN_FORMAT,
  JWT_FORMAT,
  LAST4_FORMAT,
  MAX_JWT_LENGTH,
  SAMPLE_JWT,
} from '@/modules/checkout/presentation/constants/validation.constants';

export class PaymentRequestDto {
  @ApiProperty({ example: 'tok_test_12345678' })
  @IsString()
  @Matches(CARD_TOKEN_FORMAT, { message: 'Token de tarjeta inválido' })
  cardToken!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 36 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments!: number;

  @ApiProperty({ example: 'VISA', enum: ['VISA', 'MASTERCARD', 'AMEX'] })
  @IsString()
  @MaxLength(20)
  brand!: string;

  @ApiProperty({ example: '4242' })
  @IsString()
  @Matches(LAST4_FORMAT, { message: 'Últimos 4 dígitos inválidos' })
  last4!: string;

  @ApiProperty({ example: SAMPLE_JWT })
  @IsString()
  @MaxLength(MAX_JWT_LENGTH)
  @Matches(JWT_FORMAT, { message: 'Token de aceptación inválido' })
  acceptanceToken!: string;

  @ApiProperty({ example: SAMPLE_JWT })
  @IsString()
  @MaxLength(MAX_JWT_LENGTH)
  @Matches(JWT_FORMAT, { message: 'Token de autorización inválido' })
  personalAuthToken!: string;
}
