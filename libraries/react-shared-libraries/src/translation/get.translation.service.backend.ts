import { cookies, headers } from 'next/headers';
import i18next from './i18next';
import {
  cookieName,
  defaultNS,
  fallbackLng,
  headerName,
  languages,
} from './i18n.config';
export async function getT(ns?: string, options?: any) {
  let lng = i18next.resolvedLanguage || fallbackLng;
  try {
    const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
    const detected =
      cookieStore.get(cookieName)?.value || headerStore.get(headerName);
    if (detected && languages.includes(detected)) {
      lng = detected;
    }
  } catch {
    // Fallback when invoked outside a Next.js request context
  }

  const targetNs = Array.isArray(ns) ? ns[0] : ns || defaultNS;
  if (!i18next.hasResourceBundle(lng, targetNs)) {
    await i18next.loadLanguages(lng);
    if (ns && !i18next.hasLoadedNamespace(ns)) {
      await i18next.loadNamespaces(ns);
    }
  }

  return i18next.getFixedT(
    lng,
    Array.isArray(ns) ? ns[0] : ns,
    options?.keyPrefix
  );
}
