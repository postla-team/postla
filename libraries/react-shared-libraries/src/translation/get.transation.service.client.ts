'use client';

import i18next from './i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UseTranslationOptions } from 'react-i18next/index';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { fallbackLng } from './i18n.config';

export function useT(ns?: string, options?: UseTranslationOptions<any>) {
  const { language } = useVariables();
  const isServer = typeof window === 'undefined';
  const { t } = useTranslation(ns, {
    ...options,
    ...(isServer ? { lng: language || fallbackLng } : {}),
  });
  return t;
}

export function useTranslationSettings() {
  const [savedI18next, setSavedI18next] = useState(i18next);

  return savedI18next;
}
