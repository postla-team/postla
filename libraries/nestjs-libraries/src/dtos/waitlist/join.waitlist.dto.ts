import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class JoinWaitlistDto {
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(255)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  selected_plan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  trigger_source?: string;

  // Honeypot field for spam bots
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string;
}
