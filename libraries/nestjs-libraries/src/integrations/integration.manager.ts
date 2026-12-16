import 'reflect-metadata';

import { Injectable } from '@nestjs/common';
import { XProvider } from '@gitroom/nestjs-libraries/integrations/social/x.provider';
import { SocialProvider } from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { LinkedinProvider } from '@gitroom/nestjs-libraries/integrations/social/linkedin.provider';
import { RedditProvider } from '@gitroom/nestjs-libraries/integrations/social/reddit.provider';
import { DevToProvider } from '@gitroom/nestjs-libraries/integrations/social/dev.to.provider';
import { HashnodeProvider } from '@gitroom/nestjs-libraries/integrations/social/hashnode.provider';
import { MediumProvider } from '@gitroom/nestjs-libraries/integrations/social/medium.provider';
import { FacebookProvider } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { YoutubeProvider } from '@gitroom/nestjs-libraries/integrations/social/youtube.provider';
import { TiktokProvider } from '@gitroom/nestjs-libraries/integrations/social/tiktok.provider';
import { TiktokBusinessProvider } from '@gitroom/nestjs-libraries/integrations/social/tiktok.business.provider';
import { PinterestProvider } from '@gitroom/nestjs-libraries/integrations/social/pinterest.provider';
import { DribbbleProvider } from '@gitroom/nestjs-libraries/integrations/social/dribbble.provider';
import { LinkedinPageProvider } from '@gitroom/nestjs-libraries/integrations/social/linkedin.page.provider';
import { ThreadsProvider } from '@gitroom/nestjs-libraries/integrations/social/threads.provider';
import { DiscordProvider } from '@gitroom/nestjs-libraries/integrations/social/discord.provider';
import { SlackProvider } from '@gitroom/nestjs-libraries/integrations/social/slack.provider';
import { MastodonProvider } from '@gitroom/nestjs-libraries/integrations/social/mastodon.provider';
import { BlueskyProvider } from '@gitroom/nestjs-libraries/integrations/social/bluesky.provider';
import { LemmyProvider } from '@gitroom/nestjs-libraries/integrations/social/lemmy.provider';
import { InstagramStandaloneProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.standalone.provider';
import { FarcasterProvider } from '@gitroom/nestjs-libraries/integrations/social/farcaster.provider';
import { TelegramProvider } from '@gitroom/nestjs-libraries/integrations/social/telegram.provider';
import { NostrProvider } from '@gitroom/nestjs-libraries/integrations/social/nostr.provider';
import { VkProvider } from '@gitroom/nestjs-libraries/integrations/social/vk.provider';
import { WordpressProvider } from '@gitroom/nestjs-libraries/integrations/social/wordpress.provider';
import { ListmonkProvider } from '@gitroom/nestjs-libraries/integrations/social/listmonk.provider';
import { GmbProvider } from '@gitroom/nestjs-libraries/integrations/social/gmb.provider';
import { KickProvider } from '@gitroom/nestjs-libraries/integrations/social/kick.provider';
import { TwitchProvider } from '@gitroom/nestjs-libraries/integrations/social/twitch.provider';
import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { AutomationActionParams } from '@gitroom/nestjs-libraries/integrations/automation.decorator';
import { MoltbookProvider } from '@gitroom/nestjs-libraries/integrations/social/moltbook.provider';
import { SkoolProvider } from '@gitroom/nestjs-libraries/integrations/social/skool.provider';
import { WhopProvider } from '@gitroom/nestjs-libraries/integrations/social/whop.provider';
import { MeweProvider } from '@gitroom/nestjs-libraries/integrations/social/mewe.provider';
import { TumblrProvider } from '@gitroom/nestjs-libraries/integrations/social/tumblr.provider';
import { isZernioProviderActive } from '@gitroom/nestjs-libraries/integrations/social/zernio.client';

export const socialIntegrationList: Array<SocialAbstract & SocialProvider> = [
  new XProvider(),
  new LinkedinProvider(),
  new LinkedinPageProvider(),
  new RedditProvider(),
  new InstagramProvider(),
  new InstagramStandaloneProvider(),
  new FacebookProvider(),
  new ThreadsProvider(),
  new YoutubeProvider(),
  new GmbProvider(),
  new TiktokProvider(),
  new TiktokBusinessProvider(),
  new PinterestProvider(),
  new DribbbleProvider(),
  new DiscordProvider(),
  new SlackProvider(),
  new KickProvider(),
  new TwitchProvider(),
  new MastodonProvider(),
  new BlueskyProvider(),
  new LemmyProvider(),
  new FarcasterProvider(),
  new TelegramProvider(),
  new NostrProvider(),
  new VkProvider(),
  new MediumProvider(),
  new DevToProvider(),
  new HashnodeProvider(),
  new WordpressProvider(),
  new ListmonkProvider(),
  new MoltbookProvider(),
  new WhopProvider(),
  new SkoolProvider(),
  new MeweProvider(),
  new TumblrProvider(),
  // new MastodonCustomProvider(),
];

@Injectable()
export class IntegrationManager {
  private static readonly PROVIDER_ENV_KEYS: Record<string, string[]> = {
    x: ['X_API_KEY', 'X_API_SECRET'],
    linkedin: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    'linkedin-page': ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
    reddit: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    instagram: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    'instagram-standalone': ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'],
    facebook: ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET'],
    threads: ['THREADS_APP_ID', 'THREADS_APP_SECRET'],
    youtube: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET'],
    gmb: ['GOOGLE_GMB_CLIENT_ID', 'GOOGLE_GMB_CLIENT_SECRET'],
    tiktok: ['TIKTOK_CLIENT_ID', 'TIKTOK_CLIENT_SECRET'],
    'tiktok-business': [
      'TIKTOK_BUSINESS_CLIENT_ID',
      'TIKTOK_BUSINESS_CLIENT_SECRET',
    ],
    pinterest: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'],
    dribbble: ['DRIBBBLE_CLIENT_ID', 'DRIBBBLE_CLIENT_SECRET'],
    discord: [
      'DISCORD_CLIENT_ID',
      'DISCORD_CLIENT_SECRET',
      'DISCORD_BOT_TOKEN_ID',
    ],
    slack: ['SLACK_ID', 'SLACK_SECRET'],
    kick: ['KICK_CLIENT_ID', 'KICK_SECRET'],
    twitch: ['TWITCH_CLIENT_ID', 'TWITCH_CLIENT_SECRET'],
    mastodon: ['MASTODON_CLIENT_ID', 'MASTODON_CLIENT_SECRET'],
    wrapcast: ['NEYNAR_SECRET_KEY', 'NEYNAR_CLIENT_ID'],
    telegram: ['TELEGRAM_TOKEN'],
    vk: ['VK_ID'],
    whop: ['WHOP_CLIENT_ID'],
    mewe: ['MEWE_APP_ID', 'MEWE_API_KEY'],
    tumblr: ['TUMBLR_CLIENT_ID', 'TUMBLR_CLIENT_SECRET'],
  };

  isProviderConfigured(identifier: string): boolean {
    const enabledEnv = process.env.ENABLED_PROVIDERS?.trim();
    if (enabledEnv) {
      const enabledList = enabledEnv
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      return enabledList.includes(identifier);
    }

    if (isZernioProviderActive(identifier)) {
      return true;
    }

    if (identifier === 'x') {
      const hasOAuth2 =
        Boolean(process.env.X_CLIENT_ID?.trim()) &&
        Boolean(process.env.X_CLIENT_SECRET?.trim());
      const hasOAuth1 =
        Boolean(process.env.X_API_KEY?.trim()) &&
        Boolean(process.env.X_API_SECRET?.trim());
      return hasOAuth2 || hasOAuth1;
    }

    if (identifier === 'gmb') {
      const hasGmb =
        Boolean(process.env.GOOGLE_GMB_CLIENT_ID?.trim()) &&
        Boolean(process.env.GOOGLE_GMB_CLIENT_SECRET?.trim());
      const hasYoutubeFallback =
        Boolean(process.env.YOUTUBE_CLIENT_ID?.trim()) &&
        Boolean(process.env.YOUTUBE_CLIENT_SECRET?.trim());
      return hasGmb || hasYoutubeFallback;
    }

    if (identifier === 'linkedin-page') {
      const hasPageCreds =
        Boolean(process.env.LINKEDIN_PAGE_CLIENT_ID?.trim()) &&
        Boolean(process.env.LINKEDIN_PAGE_CLIENT_SECRET?.trim());
      const hasSharedCreds =
        Boolean(process.env.LINKEDIN_CLIENT_ID?.trim()) &&
        Boolean(process.env.LINKEDIN_CLIENT_SECRET?.trim());
      return hasPageCreds || hasSharedCreds;
    }

    if (identifier === 'instagram-standalone') {
      const hasNative =
        Boolean(process.env.INSTAGRAM_APP_ID?.trim()) &&
        Boolean(process.env.INSTAGRAM_APP_SECRET?.trim());
      const hasZernio = Boolean(process.env.ZERNIO_API_KEY?.trim());
      return hasNative || hasZernio;
    }

    const requiredKeys = IntegrationManager.PROVIDER_ENV_KEYS[identifier];
    if (!requiredKeys) {
      return true;
    }

    return requiredKeys.every((key) => Boolean(process.env[key]?.trim()));
  }

  getMissingEnvKeys(identifier: string): string[] {
    if (isZernioProviderActive(identifier)) {
      return [];
    }

    if (identifier === 'x') {
      if (this.isProviderConfigured('x')) {
        return [];
      }
      return ['X_CLIENT_ID', 'X_CLIENT_SECRET'];
    }

    if (identifier === 'gmb') {
      if (this.isProviderConfigured('gmb')) {
        return [];
      }
      return ['GOOGLE_GMB_CLIENT_ID', 'GOOGLE_GMB_CLIENT_SECRET'];
    }

    if (identifier === 'linkedin-page') {
      if (this.isProviderConfigured('linkedin-page')) {
        return [];
      }
      return ['LINKEDIN_PAGE_CLIENT_ID', 'LINKEDIN_PAGE_CLIENT_SECRET'];
    }

    if (identifier === 'instagram-standalone') {
      if (this.isProviderConfigured('instagram-standalone')) {
        return [];
      }
      return ['INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'];
    }

    const requiredKeys = IntegrationManager.PROVIDER_ENV_KEYS[identifier];
    if (!requiredKeys) {
      return [];
    }

    return requiredKeys.filter((key) => !process.env[key]?.trim());
  }

  // Both are env-driven so cloud and self-hosted instances can differ:
  // HIDDEN_PROVIDERS ("tiktok,x") hides providers from the add-channel screen,
  // MIGRATE_PROVIDERS ("tiktok:tiktok-business") routes a reconnect of the old
  // provider through the new provider's OAuth and migrates the channel in
  // place, keeping its id, scheduled posts and settings.
  isHiddenProvider(identifier: string) {
    return (process.env.HIDDEN_PROVIDERS || '')
      .split(',')
      .map((p) => p.trim())
      .includes(identifier);
  }

  // Note: a target provider that implements `reConnect` is not supported - the
  // connect callback would run reConnect with the old app-scoped id before the
  // migration is attempted.
  getMigrationTarget(identifier: string): string | undefined {
    const [, target] =
      (process.env.MIGRATE_PROVIDERS || '')
        .split(',')
        .map((p) => p.trim().split(':'))
        .find(([from, to]) => from === identifier && !!to) || [];

    return target &&
      target !== identifier &&
      this.getAllowedSocialsIntegrations().includes(target)
      ? target
      : undefined;
  }

  // Reverse lookup of MIGRATE_PROVIDERS: the providers whose channels a fresh
  // connect of `identifier` should adopt instead of creating a duplicate.
  getMigrationSources(identifier: string): string[] {
    return (process.env.MIGRATE_PROVIDERS || '')
      .split(',')
      .map((p) => p.trim().split(':'))
      .filter(
        ([from, to]) =>
          to === identifier &&
          !!from &&
          from !== identifier &&
          this.getAllowedSocialsIntegrations().includes(from)
      )
      .map(([from]) => from);
  }

  async getAllIntegrations() {
    return {
      social: await Promise.all(
        socialIntegrationList
          .filter((p) => !this.isHiddenProvider(p.identifier))
          .map(async (p) => ({
            name: p.name,
            identifier: p.identifier,
            toolTip: p.toolTip,
            editor: p.editor,
            isExternal: !!p.externalUrl,
            isWeb3: !!p.isWeb3,
            isChromeExtension: !!p.isChromeExtension,
            isConfigured: this.isProviderConfigured(p.identifier),
            analyticsDays: p.analyticsDays?.() || [],
            ...(p.extensionCookies
              ? { extensionCookies: p.extensionCookies }
              : {}),
            ...(p.customFields ? { customFields: await p.customFields() } : {}),
          }))
      ),
      article: [] as any[],
    };
  }

  getAllTools(): {
    [key: string]: {
      description: string;
      dataSchema: any;
      methodName: string;
    }[];
  } {
    return socialIntegrationList.reduce(
      (all, current) => ({
        ...all,
        [current.identifier]:
          Reflect.getMetadata('custom:tool', current.constructor.prototype) ||
          [],
      }),
      {}
    );
  }

  // POST /integrations/function runs a provider method by name with the
  // channel's token as its first argument, so only @Tool methods and the ones
  // marked @DashboardFunction may be run that way.
  isDashboardCallable(provider: SocialProvider, methodName: string) {
    if (typeof (provider as any)[methodName] !== 'function') {
      return false;
    }

    const isTool = this.getAllTools()[provider.identifier]?.some(
      (p) => p.methodName === methodName
    );

    return (
      isTool ||
      !!Reflect.getMetadata(
        'custom:dashboard_function',
        provider.constructor.prototype,
        methodName
      )
    );
  }

  getAllRulesDescription(): {
    [key: string]: string;
  } {
    return socialIntegrationList.reduce(
      (all, current) => ({
        ...all,
        [current.identifier]:
          Reflect.getMetadata(
            'custom:rules:description',
            current.constructor
          ) || '',
      }),
      {}
    );
  }

  getAllPlugs() {
    return socialIntegrationList
      .map((p) => {
        return {
          name: p.name,
          identifier: p.identifier,
          plugs: (
            Reflect.getMetadata('custom:plug', p.constructor.prototype) || []
          )
            .filter((f: any) => !f.disabled)
            .map((p: any) => ({
              ...p,
              fields: p.fields.map((c: any) => ({
                ...c,
                validation: c?.validation?.toString(),
              })),
            })),
        };
      })
      .filter((f) => f.plugs.length);
  }

  // The providers that can run automations and the actions each one has
  getAllAutomations(): {
    name: string;
    identifier: string;
    actions: (AutomationActionParams & { methodName: string })[];
  }[] {
    return socialIntegrationList
      .filter(
        (p) => !!p.automationEvents && !this.isHiddenProvider(p.identifier)
      )
      .map((p) => ({
        name: p.name,
        identifier: p.identifier,
        actions:
          Reflect.getMetadata('custom:automation', p.constructor.prototype) ||
          [],
      }))
      .filter((p) => p.actions.length);
  }

  getInternalPlugs(providerName: string) {
    const p = socialIntegrationList.find((p) => p.identifier === providerName)!;
    return {
      internalPlugs:
        (
          Reflect.getMetadata(
            'custom:internal_plug',
            p.constructor.prototype
          ) || []
        ).filter((f: any) => !f.disabled) || [],
    };
  }

  getAllowedSocialsIntegrations() {
    return socialIntegrationList.map((p) => p.identifier);
  }

  // Providers that connect with a plain redirect to the platform - nothing to
  // type or install first - so following a link is enough (the same ones the
  // invite links of the add-channel screen offer)
  getLinkableSocialsIntegrations() {
    return socialIntegrationList
      .filter(
        (p) =>
          !this.isHiddenProvider(p.identifier) &&
          !p.externalUrl &&
          !p.customFields &&
          !p.isWeb3 &&
          !p.isChromeExtension
      )
      .map((p) => p.identifier);
  }
  getSocialIntegration(integration: string): SocialProvider {
    return socialIntegrationList.find((i) => i.identifier === integration)!;
  }
}
