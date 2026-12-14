import { ApiProperty } from '@nestjs/swagger';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { TransactionAmountsResponseDto } from '@/modules/checkout/presentation/dto/transaction-amounts.response.dto';
import { TransactionCardResponseDto } from '@/modules/checkout/presentation/dto/transaction-card.response.dto';
import { TransactionCustomerResponseDto } from '@/modules/checkout/presentation/dto/transaction-customer.response.dto';
import { TransactionDeliveryResponseDto } from '@/modules/checkout/presentation/dto/transaction-delivery.response.dto';
import { TransactionProductResponseDto } from '@/modules/checkout/presentation/dto/transaction-product.response.dto';

export class TransactionResponseDto {
  @ApiProperty({ format: 'uuid', example: '5d0c7b1e-3c1f-4a55-8a4e-9f0f6f7a2b10' })
  id!: string;
  @ApiProperty({ example: 'PC-000001-3F9A1C' }) reference!: string;
  @ApiProperty({ example: 'APPROVED' }) status!: TransactionStatus;
  @ApiProperty({ type: String, nullable: true, example: null }) statusMessage!: string | null;
  @ApiProperty({ example: false }) needsReview!: boolean;
  @ApiProperty({ type: TransactionProductResponseDto }) product!: TransactionProductResponseDto;
  @ApiProperty({ example: 1 }) quantity!: number;
  @ApiProperty({ type: TransactionAmountsResponseDto }) amounts!: TransactionAmountsResponseDto;
  @ApiProperty({ type: TransactionCardResponseDto }) card!: TransactionCardResponseDto;
  @ApiProperty({ type: TransactionCustomerResponseDto })
  customer!: TransactionCustomerResponseDto;
  @ApiProperty({ type: TransactionDeliveryResponseDto })
  delivery!: TransactionDeliveryResponseDto;
  @ApiProperty({ type: [Number], example: [4] }) assignedCopies!: number[];
  @ApiProperty({ type: String, nullable: true, example: '1234-1234567890-12345' })
  gatewayTransactionId!: string | null;
  @ApiProperty({ example: '2026-12-13T10:15:00.000Z' }) reservationExpiresAt!: string;
  @ApiProperty({ example: '2026-12-13T10:00:00.000Z' }) createdAt!: string;
  @ApiProperty({ type: String, nullable: true, example: '2026-12-13T10:01:00.000Z' })
  finalizedAt!: string | null;
}
