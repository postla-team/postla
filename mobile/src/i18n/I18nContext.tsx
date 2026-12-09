import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Language, SUPPORTED_LANGUAGES, TranslationKey, translations } from './translations';

const LANG_STORAGE_KEY = 'postla_language';

function detectDefaultLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale || '';
    const prefix = locale.toLowerCase().split(/[-_]/)[0] as Language;
    return SUPPORTED_LANGUAGES.includes(prefix) ? prefix : 'en';
  } catch {
    return 'en';
  }
}

interface I18nContextValue {
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'tr',
  setLanguage: async () => {},
  t: (key) => translations.tr[key],
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(detectDefaultLanguage);

  useEffect(() => {
    SecureStore.getItemAsync(LANG_STORAGE_KEY)
      .then((saved) => {
        if (saved && SUPPORTED_LANGUAGES.includes(saved as Language)) {
          setLanguageState(saved as Language);
        }
      })
      .catch(() => {});
  }, []);

  const setLanguage = useCallback(async (lang: Language) => {
    setLanguageState(lang);
    await SecureStore.setItemAsync(LANG_STORAGE_KEY, lang).catch(() => {});
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return translations[language][key] ?? translations.en[key] ?? key;
    },
    [language]
  );

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  return useContext(I18nContext);
}
