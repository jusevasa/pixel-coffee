import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';
import { PHONE_FORMAT } from '@/modules/checkout/presentation/constants/validation.constants';

export class CustomerRequestDto {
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
