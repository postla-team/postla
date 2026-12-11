import { ArrayUnique, IsArray, IsIn } from 'class-validator';
import {
  SPECIAL_DAY_COUNTRIES,
  SPECIAL_DAY_COUNTRY_NONE,
} from '@gitroom/nestjs-libraries/special-days/special.days';

export class SpecialDaysDto {
  @IsArray()
  @ArrayUnique()
  @IsIn([...SPECIAL_DAY_COUNTRIES, SPECIAL_DAY_COUNTRY_NONE], { each: true })
  specialDayCountries: string[];
}
