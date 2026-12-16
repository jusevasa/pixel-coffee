import { ApiProperty } from '@nestjs/swagger';

export class PaymentConfigResponseDto {
  @ApiProperty({ example: 'pasarela' }) provider!: string;
  @ApiProperty({ example: 'Pasarela' }) displayName!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    example: {
      publicKey: 'pub_test_abc123',
      apiUrl: 'https://pasarela.example.com/v1',
      encryptionKey: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBg...\n-----END PUBLIC KEY-----',
    },
  })
  client!: Record<string, string>;
}
