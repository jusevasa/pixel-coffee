import { ApiProperty } from '@nestjs/swagger';

export class TokenizationKeyResponseDto {
  @ApiProperty({ example: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBg...\n-----END PUBLIC KEY-----' })
  publicKey!: string;
}
