import { IsBoolean, IsOptional } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

export class TelegramDto {
  @IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Covers photo and video media with a Telegram spoiler animation (has_spoiler).',
  })
  has_spoiler?: boolean;

  @IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Protects the contents of the sent message from forwarding and saving (protect_content).',
  })
  protect_content?: boolean;

  @IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Shows the caption text above photo or video media instead of below (show_caption_above_media).',
  })
  show_caption_above_media?: boolean;
}
