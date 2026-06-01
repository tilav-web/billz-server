import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class TransferOwnershipDto {
  @ApiProperty({ description: "Yangi owner-ning user_id (tenant a'zosi bo'lishi shart)" })
  @IsUUID()
  newOwnerUserId!: string;
}
