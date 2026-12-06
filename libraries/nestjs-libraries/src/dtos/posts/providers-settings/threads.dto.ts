import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

export class ThreadsDto {
  @IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Labels the post as AI generated (Threads shows the "AI info" label). Works for text, image, video and carousel posts.',
  })
  made_with_ai?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  @JSONSchema({
    description:
      'Optional topic tag attached to the root Threads post (up to 50 characters; leading # is stripped automatically).',
  })
  topic_tag?: string;
}
