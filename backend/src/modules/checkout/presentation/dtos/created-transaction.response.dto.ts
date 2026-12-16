import { ApiProperty } from '@nestjs/swagger';
import { TransactionResponseDto } from '@/modules/checkout/presentation/dtos/transaction.response.dto';

export class CreatedTransactionResponseDto extends TransactionResponseDto {
  @ApiProperty({
    example: 'q7ZrV0m1c9v2JY3nXl8dS5tKpWb6uHfEoAaGiNyRxTw',
    description: 'Credencial del pedido; se envía como Bearer para consultarlo',
  })
  accessToken!: string;
}
