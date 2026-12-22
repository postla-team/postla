import { Ability, AbilityBuilder, AbilityClass } from '@casl/ability';
import { HttpException, Injectable } from '@nestjs/common';
import { pricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { WebhooksService } from '@gitroom/nestjs-libraries/database/prisma/webhooks/webhooks.service';
import {
  AuthorizationActions,
  Sections,
  SubscriptionException,
} from './permission.exception.class';
import {
  isMetaChannelProvider,
  isPlanLimitsEnforced,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { isZernioProviderActive } from '@gitroom/nestjs-libraries/integrations/social/zernio.client';

dayjs.extend(utc);

export type AppAbility = Ability<[AuthorizationActions, Sections]>;

@Injectable()
export class PermissionsService {
  constructor(
    private _subscriptionService: SubscriptionService,
    private _postsService: PostsService,
    private _integrationService: IntegrationService,
    private _webhooksService: WebhooksService
  ) {}
  async getPackageOptions(orgId: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(orgId);

    const tier =
      subscription?.subscriptionTier ||
      (!isPlanLimitsEnforced() ? 'PRO' : 'FREE');

    const { channel, ...all } = pricing[tier];
    return {
      subscription,
      options: {
        ...all,
        ...{ channel: tier === 'FREE' ? channel : -10 },
      },
    };
  }

  // how many more channels the plan takes, counted like the CHANNEL check
  // below; undefined when there is no limit
  async channelsLeft(orgId: string) {
    if (!isPlanLimitsEnforced()) {
      return undefined;
    }
    const { subscription, options } = await this.getPackageOptions(orgId);
    const used = (
      await this._integrationService.getIntegrationsList(orgId)
    ).filter((f) => !f.refreshNeeded).length;
    return (
      Math.max(options.channel || 0, subscription?.totalChannels || 0) - used
    );
  }

  async getMetaQuotaState(orgId: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(orgId);
    const tier = subscription?.subscriptionTier || 'FREE';
    const baseLimit = (pricing[tier] || pricing.FREE).meta_channels ?? 0;
    const extraMetaChannels = Number(subscription?.extraMetaChannels || 0);
    const limit = tier === 'FREE' ? 0 : baseLimit + extraMetaChannels;
    const list = await this._integrationService.getIntegrationsList(orgId);
    const channels = list.filter(
      (i) => !i.disabled && isMetaChannelProvider(i.providerIdentifier)
    );

    return { tier, limit, used: channels.length, channels };
  }

  // Zernio bills every connected account, so this has to pass before anyone is
  // sent to connect one, from the dashboard, the public API or a connect link.
  // Reconnecting (refresh: id or internal id) a channel that already holds a
  // slot is not limited
  async assertZernioChannelAllowed(
    orgId: string,
    provider: string,
    refresh?: string
  ) {
    if (!isZernioProviderActive(provider)) {
      return;
    }

    const quota = await this.getMetaQuotaState(orgId);
    if (quota.tier === 'FREE' && process.env.ZERNIO_ALLOW_FREE !== 'true') {
      throw new HttpException(
        isMetaChannelProvider(provider)
          ? 'Instagram, Facebook, YouTube, TikTok and Google Business connections require a paid plan'
          : 'This channel connection requires a paid plan',
        402
      );
    }

    if (
      isMetaChannelProvider(provider) &&
      quota.used >= quota.limit &&
      !quota.channels.some(
        (i) => !!refresh && [i.id, i.internalId].includes(refresh)
      )
    ) {
      throw new HttpException(
        `You have reached your plan limit of ${quota.limit} Instagram/Facebook/YouTube/TikTok/Google Business channels (${quota.used}/${quota.limit}). Upgrade your plan or add extra channel slots in Billing.`,
        402
      );
    }
  }

  async assertPostPlanLimits(
    orgId: string,
    params: { type?: string; date?: string; posts?: any[] }
  ) {
    if (!isPlanLimitsEnforced()) {
      return;
    }

    const { options } = await this.getPackageOptions(orgId);

    // 1. Schedule horizon check (e.g. max 7 days ahead on Free plan)
    if (
      options.max_schedule_days &&
      params.type !== 'draft' &&
      params.type !== 'now'
    ) {
      const maxDate = dayjs
        .utc()
        .add(options.max_schedule_days, 'day')
        .endOf('day');
      const candidateDates = [
        params.date,
        ...(params.posts || []).map((p) => p?.date),
      ].filter(Boolean) as string[];

      for (const candidate of candidateDates) {
        if (dayjs.utc(candidate).isAfter(maxDate)) {
          throw new SubscriptionException({
            section: Sections.SCHEDULE_HORIZON,
            action: AuthorizationActions.Create,
          });
        }
      }
    }

    // 2. Auto first comment / thread / plug check on Free plan
    if (options.auto_first_comment === false && Array.isArray(params.posts)) {
      const usesAutoCommentOrPlug = params.posts.some((post) => {
        const hasMultipleValues =
          Array.isArray(post?.value) && post.value.length > 1;
        const hasActivePlug =
          post?.settings &&
          typeof post.settings === 'object' &&
          Object.entries(post.settings).some(
            ([key, val]) => key.startsWith('plug--') && Boolean(val)
          );
        return hasMultipleValues || hasActivePlug;
      });

      if (usesAutoCommentOrPlug) {
        throw new SubscriptionException({
          section: Sections.AUTO_FIRST_COMMENT,
          action: AuthorizationActions.Create,
        });
      }
    }
  }

  async check(
    orgId: string,
    created_at: Date,
    permission: 'USER' | 'ADMIN' | 'SUPERADMIN',
    requestedPermission: Array<[AuthorizationActions, Sections]>,
    refreshChannelId?: string
  ) {
    const { can, build } = new AbilityBuilder<
      Ability<[AuthorizationActions, Sections]>
    >(Ability as AbilityClass<AppAbility>);

    if (
      requestedPermission.length === 0 ||
      !isPlanLimitsEnforced()
    ) {
      for (const [action, section] of requestedPermission) {
        if (
          section === Sections.ADMIN &&
          !['ADMIN', 'SUPERADMIN'].includes(permission)
        ) {
          continue;
        }
        can(action, section);
      }
      return build({
        detectSubjectType: (item) =>
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore
          item.constructor,
      });
    }

    const { subscription, options } = await this.getPackageOptions(orgId);
    for (const [action, section] of requestedPermission) {
      // check for the amount of channels
      if (section === Sections.CHANNEL) {
        // Refreshing an existing channel doesn't add a new one, so skip the limit check
        // but only if the channel actually belongs to this org
        if (refreshChannelId) {
          const existingIntegration =
            await this._integrationService.getIntegrationByInternalId(
              orgId,
              refreshChannelId
            );
          if (existingIntegration) {
            can(action, section);
            continue;
          }
        }

        const totalChannels = (
          await this._integrationService.getIntegrationsList(orgId)
        ).filter((f) => !f.refreshNeeded).length;

        if (
          (options.channel && options.channel > totalChannels) ||
          (subscription?.totalChannels || 0) > totalChannels
        ) {
          can(action, section);
          continue;
        }
      }

      if (section === Sections.WEBHOOKS) {
        const totalWebhooks = await this._webhooksService.getTotal(orgId);
        if (totalWebhooks < options.webhooks) {
          can(AuthorizationActions.Create, section);
          continue;
        }
      }

      // check for posts per month
      if (section === Sections.POSTS_PER_MONTH) {
        const createdAt =
          (await this._subscriptionService.getSubscription(orgId))?.createdAt ||
          created_at;
        const totalMonthPast = Math.abs(
          dayjs(createdAt).diff(dayjs(), 'month')
        );
        const checkFrom = dayjs(createdAt).add(totalMonthPast, 'month');
        const count = await this._postsService.countPostsFromDay(
          orgId,
          checkFrom.toDate()
        );

        if (count < options.posts_per_month) {
          can(action, section);
          continue;
        }
      }

      if (section === Sections.TEAM_MEMBERS && options.team_members) {
        can(action, section);
        continue;
      }

      if (
        section === Sections.ADMIN &&
        ['ADMIN', 'SUPERADMIN'].includes(permission)
      ) {
        can(action, section);
        continue;
      }

      if (
        section === Sections.COMMUNITY_FEATURES &&
        options.community_features
      ) {
        can(action, section);
        continue;
      }

      if (
        section === Sections.FEATURED_BY_GITROOM &&
        options.featured_by_gitroom
      ) {
        can(action, section);
        continue;
      }

      if (section === Sections.AI && options.ai) {
        can(action, section);
        continue;
      }

      if (
        section === Sections.IMPORT_FROM_CHANNELS &&
        options.import_from_channels
      ) {
        can(action, section);
      }
    }

    return build({
      detectSubjectType: (item) =>
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        item.constructor,
    });
  }
}
