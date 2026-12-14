import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class DeliveryRequestDto {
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
