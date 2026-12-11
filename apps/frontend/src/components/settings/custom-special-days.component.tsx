'use client';

import React, { FC, useCallback } from 'react';
import useSWR from 'swr';
import i18next from 'i18next';
import { FormProvider, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { boolean, object, string } from 'yup';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { Button } from '@gitroom/react/form/button';
import { Checkbox } from '@gitroom/react/form/checkbox';
import { Input } from '@gitroom/react/form/input';
import { deleteDialog } from '@gitroom/react/helpers/delete.dialog';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { CustomSpecialDayEntry } from '@gitroom/nestjs-libraries/special-days/special.days';

export const useCustomSpecialDays = () => {
  const fetch = useFetch();

  const load = useCallback(async () => {
    return (await fetch('/custom-special-days')).json();
  }, []);

  return useSWR<CustomSpecialDayEntry[]>('custom-special-days', load, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: false,
    revalidateOnMount: true,
    refreshWhenHidden: false,
    refreshWhenOffline: false,
  });
};

// the date is a plain calendar day, so it is formatted in UTC and never
// shifts to the neighbouring day in the user's timezone
const formatDate = (date: string) =>
  new Intl.DateTimeFormat(i18next.resolvedLanguage, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

const customSpecialDaySchema = object().shape({
  name: string().trim().required().max(60),
  date: string().required(),
  repeatYearly: boolean().required(),
});

const AddCustomSpecialDay: FC<{ reload: () => void }> = ({ reload }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modal = useModals();
  const form = useForm({
    resolver: yupResolver(customSpecialDaySchema),
    defaultValues: { name: '', date: '', repeatYearly: false },
  });

  const submit = useCallback(
    async (values: {
      name?: string;
      date?: string;
      repeatYearly?: boolean;
    }) => {
      const response = await fetch('/custom-special-days', {
        method: 'POST',
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        toaster.show(
          t('special_days_custom_add_failed', 'Could not add the special day'),
          'warning'
        );
        return;
      }

      modal.closeCurrent();
      reload();
    },
    [fetch, modal, reload, toaster, t]
  );

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(submit)}
        className="flex flex-col gap-[8px]"
      >
        <Input
          label="Name"
          translationKey="special_days_custom_name"
          name="name"
          maxLength={60}
        />
        <Input
          label="Date"
          translationKey="special_days_custom_date"
          name="date"
          type="date"
        />
        <Checkbox
          label={t('special_days_custom_repeat', 'Repeat every year')}
          {...form.register('repeatYearly')}
        />
        <Button
          type="submit"
          loading={form.formState.isSubmitting}
          disabled={form.formState.isSubmitting}
        >
          {t('add', 'Add')}
        </Button>
      </form>
    </FormProvider>
  );
};

const CustomSpecialDaysComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const modal = useModals();
  const { data, mutate, isLoading } = useCustomSpecialDays();
  // an error response is not a list, show nothing instead of breaking the card
  const days = Array.isArray(data) ? data : [];

  const addDay = useCallback(() => {
    modal.openModal({
      title: t('special_days_custom_add_title', 'Add a special day'),
      withCloseButton: true,
      children: <AddCustomSpecialDay reload={mutate} />,
    });
  }, [modal, mutate, t]);

  const removeDay = useCallback(
    (day: CustomSpecialDayEntry) => async () => {
      const approved = await deleteDialog(
        t(
          'are_you_sure_you_want_to_delete',
          'Are you sure you want to delete {{name}}?',
          { name: day.name, interpolation: { escapeValue: false } }
        )
      );
      if (!approved) {
        return;
      }

      const response = await fetch(`/custom-special-days/${day.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        toaster.show(
          t(
            'special_days_custom_delete_failed',
            'Could not delete the special day'
          ),
          'warning'
        );
        return;
      }

      mutate();
    },
    [fetch, mutate, toaster, t]
  );

  return (
    <div className="flex flex-col gap-[16px] border-t border-newBorder pt-[24px]">
      <div className="flex flex-col">
        <div className="text-[14px]">
          {t('special_days_custom_title', 'Your own days')}
        </div>
        <div className="text-[12px] text-textItemBlur">
          {t(
            'special_days_custom_description',
            'Add days that are only yours, like a campaign start or an anniversary. They are marked on the calendar and trigger the same reminder.'
          )}
        </div>
      </div>
      {isLoading && (
        <div className="animate-pulse text-[12px] text-textItemBlur">
          {t('loading', 'Loading...')}
        </div>
      )}
      {!isLoading && days.length === 0 && (
        <div className="text-[12px] text-textItemBlur">
          {t('special_days_custom_empty', 'No days added yet.')}
        </div>
      )}
      {days.map((day) => (
        <div
          key={day.id}
          className="flex items-center justify-between gap-[12px] mobile:flex-wrap"
        >
          <div className="flex flex-col min-w-0 flex-1 mobile:basis-full">
            <div className="text-[14px] break-words">{day.name}</div>
            <div className="text-[12px] text-textItemBlur">
              {formatDate(day.date)}
              {day.repeatYearly &&
                ` · ${t('special_days_custom_every_year', 'Every year')}`}
            </div>
          </div>
          <Button className="mobile:w-full" onClick={removeDay(day)}>
            {t('delete', 'Delete')}
          </Button>
        </div>
      ))}
      <div>
        <Button className="mobile:w-full" onClick={addDay}>
          {t('special_days_custom_add', 'Add a day')}
        </Button>
      </div>
    </div>
  );
};

export default CustomSpecialDaysComponent;
