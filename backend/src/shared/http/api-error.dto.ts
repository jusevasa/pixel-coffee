import { ApiProperty } from '@nestjs/swagger';
import { StockShortageDto } from '@/shared/http/stock-shortage.dto';

class ApiErrorDetail {
  @ApiProperty({ example: 'NOT_FOUND' }) code!: string;
  @ApiProperty({ example: 'No encontramos lo que buscas' }) message!: string;
  @ApiProperty({
    required: false,
    type: Object,
    additionalProperties: { type: 'string' },
    example: { slug: 'El identificador no es válido' },
  })
  fields?: Record<string, string>;
  @ApiProperty({ required: false, type: [StockShortageDto] })
  shortages?: StockShortageDto[];
}

export class ApiErrorResponse {
  @ApiProperty({ type: ApiErrorDetail }) error!: ApiErrorDetail;
}
