'use client';

import { useCallback, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { classValidatorResolver } from '@hookform/resolvers/class-validator';
import copy from 'copy-to-clipboard';
import { Button } from '@gitroom/react/form/button';
import { Input } from '@gitroom/react/form/input';
import { Textarea } from '@gitroom/react/form/textarea';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { POSTLA_CONTACT_EMAIL } from '@gitroom/frontend/components/legal/legal.shell';
import { SupportMessageDto } from '@gitroom/nestjs-libraries/dtos/users/support.message.dto';

export const SupportForm = () => {
  const t = useT();
  const fetch = useFetch();
  const toast = useToaster();
  const modals = useModals();
  const resolver = useMemo(() => {
    return classValidatorResolver(SupportMessageDto);
  }, []);
  const form = useForm({
    values: {
      subject: '',
      message: '',
    },
    resolver,
    mode: 'onChange',
  });

  const submit = useCallback(
    async (values: { subject: string; message: string }) => {
      const response = await fetch('/user/support', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      const { sent } = response.ok ? await response.json() : { sent: false };
      if (!sent) {
        toast.show(
          t(
            'support_send_failed',
            'Your message could not be sent. Please email us instead.'
          ),
          'warning'
        );
        return;
      }
      modals.closeAll();
      toast.show(
        t('support_message_sent', 'Your message was sent. We reply by email.')
      );
    },
    []
  );

  // a mailto link does nothing where no mail app is set, so the address is copied
  const copyAddress = useCallback(() => {
    copy(POSTLA_CONTACT_EMAIL);
    toast.show(t('support_email_copied', 'Email address copied'));
  }, []);

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(submit)}
        className="flex flex-col gap-[6px]"
      >
        <Input
          label={t('support_subject', 'Subject')}
          name="subject"
          maxLength={150}
        />
        <Textarea
          label={t('support_message', 'Message')}
          name="message"
          maxLength={5000}
        />
        <Button type="submit" loading={form.formState.isSubmitting}>
          {t('send_message', 'Send Message')}
        </Button>
        <div className="text-[13px] text-textItemBlur text-center mt-[8px]">
          {t('support_or_email', 'Or email us at')}{' '}
          <button
            type="button"
            onClick={copyAddress}
            className="underline cursor-pointer hover:text-newTextColor"
          >
            {POSTLA_CONTACT_EMAIL}
          </button>
        </div>
      </form>
    </FormProvider>
  );
};
