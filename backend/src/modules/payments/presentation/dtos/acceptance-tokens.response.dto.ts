import { ApiProperty } from '@nestjs/swagger';

export class AcceptanceTokensResponseDto {
  @ApiProperty({ example: 'eyJhbGciOi...' }) acceptanceToken!: string;
  @ApiProperty({ example: 'https://pasarela.example.com/reglamento.pdf' })
  acceptancePermalink!: string;
  @ApiProperty({ example: 'eyJhbGciOi...' }) personalAuthToken!: string;
  @ApiProperty({ example: 'https://pasarela.example.com/politica.pdf' })
  personalAuthPermalink!: string;
}
