import { parse } from 'tldts';

const SHARED_HOSTING_SUFFIXES = [
  'trycloudflare.com',
  'sslip.io',
  'nip.io',
  'ngrok-free.app',
  'ngrok.io',
];

export function getCookieUrlFromDomain(domain: string) {
  const url = parse(domain, { allowPrivateDomains: true });
  if (
    url.hostname &&
    SHARED_HOSTING_SUFFIXES.some(
      (suffix) =>
        url.hostname === suffix || url.hostname!.endsWith('.' + suffix)
    )
  ) {
    return url.hostname;
  }
  return url.domain! ? '.' + url.domain! : url.hostname!;
}
