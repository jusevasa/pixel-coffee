import { ApiProperty } from '@nestjs/swagger';

export class TransactionCustomerResponseDto {
  @ApiProperty({ example: 'l***@correo.com' }) maskedEmail!: string;
  @ApiProperty({ example: 'Laura Gómez' }) fullName!: string;
}
