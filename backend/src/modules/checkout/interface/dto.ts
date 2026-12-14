import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const PHONE_FORMAT = /^\+?[0-9 ()-]{1,20}$/;
const CARD_TOKEN_FORMAT = /^tok_[A-Za-z0-9_-]{8,200}$/;
const JWT_FORMAT = /^[\w-]+\.[\w-]+\.[\w-]*$/;
const LAST4_FORMAT = /^\d{4}$/;
const MAX_JWT_LENGTH = 4096;
const SAMPLE_JWT = 'eyJhbGciOi.eyJwZXJtYWxpbms.c2lnbmF0dXJl';

export class QuoteDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 2, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  quantity!: number;

  @ApiProperty({ example: 'BOG' })
  @IsString()
  @MaxLength(10)
  cityCode!: string;
}

export class CustomerDto {
  @ApiProperty({ example: 'laura@correo.com' })
  @IsString()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'Laura Gómez' })
  @IsString()
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: '300 123 4567' })
  @IsString()
  @MaxLength(20)
  @Matches(PHONE_FORMAT, { message: 'Celular inválido' })
  phone!: string;
}

export class DeliveryDto {
  @ApiProperty({ example: 'BOG' })
  @IsString()
  @MaxLength(10)
  cityCode!: string;

  @ApiProperty({ example: 'Calle 1 # 2-3' })
  @IsString()
  @MaxLength(160)
  addressLine!: string;

  @ApiPropertyOptional({ example: 'Apto 401' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  addressDetail?: string;
}

export class PaymentDto {
  @ApiProperty({ example: 'tok_test_12345678' })
  @IsString()
  @Matches(CARD_TOKEN_FORMAT, { message: 'Token de tarjeta inválido' })
  cardToken!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 36 })
  @IsInt()
  @Min(1)
  @Max(36)
  installments!: number;

  @ApiProperty({ example: 'VISA', enum: ['VISA', 'MASTERCARD'] })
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

export class CreateTransactionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  quantity!: number;

  @ApiProperty({ type: CustomerDto })
  @IsObject()
  @ValidateNested()
  @Type(() => CustomerDto)
  customer!: CustomerDto;

  @ApiProperty({ type: DeliveryDto })
  @IsObject()
  @ValidateNested()
  @Type(() => DeliveryDto)
  delivery!: DeliveryDto;

  @ApiProperty({ type: PaymentDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PaymentDto)
  payment!: PaymentDto;
}
