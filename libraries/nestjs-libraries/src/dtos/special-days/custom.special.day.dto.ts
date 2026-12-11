import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CustomSpecialDayDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  // the pattern rejects a time part, strict rejects days that do not exist
  // (2027-02-30)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  date: string;

  @IsBoolean()
  repeatYearly: boolean;
}
