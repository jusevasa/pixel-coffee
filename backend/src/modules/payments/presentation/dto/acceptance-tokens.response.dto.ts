import { ApiProperty } from '@nestjs/swagger';

export class AcceptanceTokensResponseDto {
  @ApiProperty({ example: 'eyJhbGciOi...' }) acceptanceToken!: string;
  @ApiProperty({ example: 'https://wompi.com/assets/downloadble/reglamento.pdf' })
  acceptancePermalink!: string;
  @ApiProperty({ example: 'eyJhbGciOi...' }) personalAuthToken!: string;
  @ApiProperty({ example: 'https://wompi.com/assets/downloadble/politica.pdf' })
  personalAuthPermalink!: string;
}
