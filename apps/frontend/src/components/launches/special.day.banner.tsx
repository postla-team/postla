'use client';

import { FC, useCallback, useMemo } from 'react';
import useCookie from 'react-use-cookie';
import { Button } from '@gitroom/react/form/button';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import {
  useCalendar,
  useNow,
} from '@gitroom/frontend/components/launches/calendar.context';
import { useAddPostModal } from '@gitroom/frontend/components/launches/calendar';
import {
  useSpecialDayName,
  useSpecialDays,
} from '@gitroom/frontend/components/launches/helpers/use.special.days';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { CalendarIcon, CloseIcon } from '@gitroom/frontend/components/ui/icons';
import {
  getUpcomingSpecialDay,
  SpecialDay,
  UpcomingSpecialDay,
} from '@gitroom/nestjs-libraries/special-days/special.days';

const dismissId = (day: SpecialDay) => `${day.key}:${day.date}`;

const SpecialDayBannerContent: FC<{
  upcoming: UpcomingSpecialDay;
  onDismiss: () => void;
}> = ({ upcoming, onDismiss }) => {
  const t = useT();
  const { integrations } = useCalendar();
  const specialDayName = useSpecialDayName();
  // same call the month view makes for a day cell, so the modal opens the same way
  const addModal = useAddPostModal(
    newDayjs(upcoming.day.date).endOf('day'),
    true
  );

  const name = specialDayName(upcoming.day);
  const params = { name, interpolation: { escapeValue: false } };
  const message =
    upcoming.daysLeft === 0
      ? t('special_day_today', '{{name}}: today', params)
      : upcoming.daysLeft === 1
      ? t('special_day_tomorrow', '{{name}}: tomorrow', params)
      : t('special_day_days_left', '{{name}}: {{days}} days left', {
          ...params,
          days: upcoming.daysLeft,
        });

  return (
    <div className="mb-[12px] flex items-center gap-[12px] rounded-[12px] border border-newBorder bg-newBgColorInner px-[16px] py-[10px] text-[14px] text-newTextColor mobile:flex-wrap">
      <CalendarIcon className="shrink-0 text-newTableTextFocused" />
      <div className="flex-1 min-w-0">{message}</div>
      {integrations.length > 0 && (
        <Button type="button" onClick={addModal}>
          {t('special_day_prepare_post', 'Prepare a post')}
        </Button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('special_day_dismiss', 'Dismiss')}
        className="shrink-0 text-textItemBlur hover:text-newTextColor"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
};

export const SpecialDayBanner: FC = () => {
  const { days } = useSpecialDays();
  const [dismissed, setDismissed] = useCookie('specialDaysDismissed', '');
  // hourly clock, so the banner also moves on when the day changes while open
  const today = useNow('hour').format('YYYY-MM-DD');

  const dismissedIds = useMemo(
    () => dismissed.split(',').filter(Boolean),
    [dismissed]
  );

  const upcoming = useMemo(
    () =>
      getUpcomingSpecialDay(
        days.filter((day) => !dismissedIds.includes(dismissId(day))),
        today
      ),
    [days, dismissedIds, today]
  );

  const onDismiss = useCallback(() => {
    if (!upcoming) {
      return;
    }
    setDismissed([...dismissedIds, dismissId(upcoming.day)].join(','), {
      days: 400,
    });
  }, [upcoming, dismissedIds, setDismissed]);

  if (!upcoming) {
    return null;
  }

  return <SpecialDayBannerContent upcoming={upcoming} onDismiss={onDismiss} />;
};
