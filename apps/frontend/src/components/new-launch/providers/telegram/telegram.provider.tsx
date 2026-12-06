'use client';

import {
  PostComment,
  withProvider,
} from '@gitroom/frontend/components/new-launch/providers/high.order.provider';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useSettings } from '@gitroom/frontend/components/launches/helpers/use.values';
import { TelegramDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/telegram.dto';
import { Checkbox } from '@gitroom/react/form/checkbox';

const SettingsComponent = () => {
  const t = useT();
  const { register } = useSettings();

  return (
    <div className="flex flex-col gap-[12px]">
      <Checkbox
        label={t('telegram_has_spoiler', 'Hide media behind spoiler')}
        {...register('has_spoiler')}
      />
      <Checkbox
        label={t(
          'telegram_protect_content',
          'Protect content (prevent forwarding & saving)'
        )}
        {...register('protect_content')}
      />
      <Checkbox
        label={t(
          'telegram_show_caption_above_media',
          'Show caption above media'
        )}
        {...register('show_caption_above_media')}
      />
    </div>
  );
};

export default withProvider({
  postComment: PostComment.COMMENT,
  minimumCharacters: [],
  SettingsComponent: SettingsComponent,
  CustomPreviewComponent: undefined,
  dto: TelegramDto,
  maximumCharacters: (settings, hasMedia) => (hasMedia ? 1024 : 4096),
});
