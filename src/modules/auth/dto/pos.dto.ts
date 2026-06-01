import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length, Matches } from 'class-validator';

export class PairDeviceDto {
  @ApiProperty()
  @IsUUID()
  branchId!: string;

  @ApiProperty({ example: 'Kassa #1 iPad' })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ example: 'fp-abc123' })
  @IsString()
  @Length(4, 200)
  deviceFingerprint!: string;
}

export class PosUsersDto {
  @ApiProperty()
  @IsString()
  deviceToken!: string;
}

export class PosPinLoginDto {
  @ApiProperty()
  @IsString()
  deviceToken!: string;

  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiProperty({ example: '1234' })
  @Matches(/^\d{4,6}$/)
  pin!: string;
}

export class PosElevateDto {
  @ApiProperty()
  @IsUUID()
  managerUserId!: string;

  @ApiProperty({ example: '4321' })
  @Matches(/^\d{4,6}$/)
  managerPin!: string;

  @ApiProperty({ example: 'sale.refund' })
  @IsString()
  requiredPermission!: string;
}
