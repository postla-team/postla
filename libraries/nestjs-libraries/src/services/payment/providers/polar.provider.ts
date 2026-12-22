import { BadRequestException, HttpException } from '@nestjs/common';
import dayjs from 'dayjs';
import { createPolar, models, webhooks } from '@polar-sh/sdk/2026-10';
import {
  PaymentInvoice,
  PaymentPlatform,
  PaymentProvider,
  PaymentProviderAbstract,
} from '@gitroom/nestjs-libraries/services/payment/payment.provider.interface';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { OrganizationService } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service';
import { pricing } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { BillingSubscribeDto } from '@gitroom/nestjs-libraries/dtos/billing/billing.subscribe.dto';
import {
  META_ADDON_MAX_QUANTITY,
  META_ADDON_MIN_QUANTITY,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';

import { POLAR_PROVIDER } from '@gitroom/nestjs-libraries/services/payment/payment.providers';

type Billing = BillingSubscribeDto['billing'];
type Period = BillingSubscribeDto['period'];

// A subscription whose renewal payment failed (past_due) is still live: Polar
// retries the payment and revokes it when it gives up
const LIVE_STATUSES: models.SubscriptionStatus[] = [
  'active',
  'trialing',
  'past_due',
];

// Polar (merchant of record) is the web checkout / billing platform.
// Polar is the source of truth: a webhook only tells us *which* organization to
// re-check, we always load its subscription from the API instead of trusting
// the event payload.
// The Polar customer external id is the Postiz organization id, the checkout
// sets it, so every subscription event can be mapped back to the organization.
// POLAR_PRODUCT_IDS maps our plans to Polar products, e.g.
// {"PRO_MONTHLY":"<polar product id>","PRO_YEARLY":"<polar product id>"}
@PaymentProvider({ provider: POLAR_PROVIDER })
export class PolarProvider extends PaymentProviderAbstract {
  platform: PaymentPlatform = 'web';

  constructor(
    private _subscriptionService: SubscriptionService,
    private _organizationService: OrganizationService
  ) {
    super();
  }

  private client() {
    const accessToken = process.env.POLAR_ACCESS_TOKEN;
    if (!accessToken) {
      throw new HttpException('Polar is not configured', 400);
    }

    return createPolar({
      accessToken,
      environment:
        process.env.POLAR_ENVIRONMENT === 'sandbox' ? 'sandbox' : 'production',
    });
  }

  private productIds(): Record<string, string> {
    try {
      return JSON.parse(process.env.POLAR_PRODUCT_IDS || '{}');
    } catch (err) {
      console.error('POLAR_PRODUCT_IDS is not a valid JSON');
      return {};
    }
  }

  private getProductId(billing: Billing, period: Period) {
    const productId = this.productIds()[`${billing}_${period}`];
    if (!productId) {
      throw new HttpException(
        `Polar product for ${billing} ${period} is not configured`,
        400
      );
    }

    return productId;
  }

  private parseProductId(productId: string) {
    const products = this.productIds();
    const key = Object.keys(products).find((p) => products[p] === productId);
    if (!key) {
      return undefined;
    }

    const parts = key.split('_');
    if (parts.length !== 2) {
      return undefined;
    }

    const [billing, period] = parts;
    if (
      !['STANDARD', 'TEAM', 'PRO', 'ULTIMATE'].includes(billing) ||
      !['MONTHLY', 'YEARLY'].includes(period)
    ) {
      return undefined;
    }

    return { billing: billing as Billing, period: period as Period };
  }

  private isMetaAddonProductId(productId: string): boolean {
    const products = this.productIds();
    const key = Object.keys(products).find((p) => products[p] === productId);
    return key === 'META_ADDON_MONTHLY' || key === 'META_ADDON_YEARLY';
  }

  override getAvailableMetaAddons(): {
    monthly: boolean;
    yearly: boolean;
    mode: 'units' | 'seats';
  } {
    const products = this.productIds();
    return {
      monthly: Boolean(products['META_ADDON_MONTHLY']),
      yearly: Boolean(products['META_ADDON_YEARLY']),
      mode: 'units',
    };
  }

  override async purchaseMetaAddon(
    organizationId: string,
    userId: string,
    rawQuantity: number,
    period: 'MONTHLY' | 'YEARLY'
  ): Promise<{
    url?: string;
    updated?: boolean;
    extraMetaChannels?: number;
  }> {
    const quantity = Math.floor(rawQuantity);
    if (
      !Number.isFinite(quantity) ||
      quantity < META_ADDON_MIN_QUANTITY ||
      quantity > META_ADDON_MAX_QUANTITY
    ) {
      throw new HttpException(
        `Extra channel quantity must be between ${META_ADDON_MIN_QUANTITY} and ${META_ADDON_MAX_QUANTITY}.`,
        400
      );
    }

    const existing =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );
    const live = await this.getLiveSubscriptions(organizationId).catch(
      () => [] as models.Subscription[]
    );
    const livePlan = this.findPlanSubscription(live);
    const hasPaidPlan =
      !!livePlan ||
      (!!existing && (existing.subscriptionTier as string) !== 'FREE');
    if (!hasPaidPlan) {
      throw new HttpException(
        'Please subscribe to a paid plan first before adding extra Instagram/Facebook/YouTube/TikTok/Google Business channels.',
        400
      );
    }

    const productId = this.productIds()[`META_ADDON_${period}`];
    if (!productId) {
      throw new HttpException(
        'Extra Instagram/Facebook/YouTube/TikTok/Google Business channel add-on is not configured yet.',
        400
      );
    }

    const existingAddon = live.find((subscription) =>
      this.isMetaAddonProductId(subscription.product_id)
    );
    if (existingAddon) {
      if (existingAddon.product_id === productId) {
        try {
          await this.client().subscriptions.update(existingAddon.id, {
            units: quantity,
            proration_behavior: 'invoice',
          });
          await this.syncSubscription(organizationId);
          return { updated: true, extraMetaChannels: quantity };
        } catch (err) {
          console.error('polar_meta_addon_update_failed', {
            organization_id: organizationId,
            error: (err as Error)?.message,
          });
          return this.portalLink(organizationId);
        }
      }
      return this.portalLink(organizationId);
    }

    const checkout = await this.client().checkouts.create({
      products: [productId],
      units: quantity,
      min_units: META_ADDON_MIN_QUANTITY,
      max_units: META_ADDON_MAX_QUANTITY,
      external_customer_id: organizationId,
      success_url: `${process.env['FRONTEND_URL']}/billing?addon=success&check={CHECKOUT_ID}`,
      return_url: `${process.env['FRONTEND_URL']}/billing?cancel=true`,
      metadata: {
        organizationId,
        userId,
        type: 'meta_addon',
        quantity,
        period,
      },
    });

    return { url: checkout.url };
  }

  validateWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ) {
    const secret = process.env.POLAR_WEBHOOK_SECRET;
    if (!secret) {
      throw new HttpException('Invalid webhook authorization', 401);
    }

    const header = (name: string) => {
      const value = headers[name];
      return (Array.isArray(value) ? value[0] : value) || '';
    };

    return webhooks
      .validateEvent(
        rawBody,
        {
          'webhook-id': header('webhook-id'),
          'webhook-timestamp': header('webhook-timestamp'),
          'webhook-signature': header('webhook-signature'),
        },
        secret
      )
      .catch((err) => {
        // An event type this SDK version does not know is acknowledged, Polar
        // would otherwise retry it forever
        if (err instanceof webhooks.PolarWebhookUnknownTypeError) {
          return null;
        }
        if (err instanceof webhooks.PolarWebhookVerificationError) {
          throw new HttpException('Invalid webhook authorization', 401);
        }
        throw new HttpException('Invalid webhook payload', 400);
      });
  }

  // Never throws: a failure here would leave a paying customer half applied,
  // the client side sync (checkSubscription / sync) re-checks it afterwards.
  async processWebhook(event: { type?: string; data?: any } | null) {
    if (!event?.type?.startsWith('subscription.')) {
      return { ok: true };
    }

    const organizationId = event.data?.customer?.external_id;
    if (!organizationId) {
      return { ok: true };
    }

    try {
      await this.syncSubscription(organizationId);
    } catch (err) {
      console.error('polar_webhook_sync_failed', {
        organization_id: organizationId,
        event: event.type,
        error: (err as Error)?.message,
      });
    }

    return { ok: true };
  }

  override async syncSubscription(organizationId: string) {
    const organization = await this._organizationService.getOrgById(
      organizationId
    );
    if (!organization) {
      return { active: false };
    }

    const live = await this.getLiveSubscriptions(organizationId);
    const active = this.findPlanSubscription(live);
    if (!active) {
      // A live subscription of a product we do not know (POLAR_PRODUCT_IDS not
      // up to date) must not downgrade a paying customer
      if (live.length) {
        console.error('polar_unknown_product', {
          organization_id: organizationId,
          products: live.map((subscription) => subscription.product_id),
        });
        return { active: false };
      }

      await this._subscriptionService.deleteSubscriptionByOrgId(
        organizationId,
        POLAR_PROVIDER
      );
      return { active: false };
    }

    const { billing, period } = this.parseProductId(active.product_id)!;
    const extraMetaChannels = live.reduce((sum, subscription) => {
      if (!this.isMetaAddonProductId(subscription.product_id)) {
        return sum;
      }
      return sum + Math.max(0, Number(subscription.units ?? subscription.seats ?? 1));
    }, 0);

    await this._subscriptionService.createOrUpdateSubscriptionByOrg(
      active.status === 'trialing',
      organizationId,
      POLAR_PROVIDER,
      active.checkout_id || active.id,
      pricing[billing].channel!,
      billing,
      period,
      this.cancelAt(active),
      extraMetaChannels
    );
    await this._subscriptionService.updateExtraMetaChannels(
      organizationId,
      extraMetaChannels
    );

    return { active: true };
  }

  // Unix seconds the subscription ends at, null while it renews
  private cancelAt(subscription: models.Subscription) {
    return subscription.cancel_at_period_end
      ? dayjs(subscription.ends_at || subscription.current_period_end).unix()
      : null;
  }

  // Live (active / trialing / past due) subscriptions of the organization, newest first
  private async getLiveSubscriptions(organizationId: string) {
    const { items } = await this.client().subscriptions.list({
      external_customer_id: organizationId,
      status: LIVE_STATUSES,
      limit: 100,
    });

    return items;
  }

  private findPlanSubscription(subscriptions: models.Subscription[]) {
    return subscriptions.find((subscription) =>
      this.parseProductId(subscription.product_id)
    );
  }

  // The live subscription of one of our plans
  private async getActiveSubscription(organizationId: string) {
    return this.findPlanSubscription(
      await this.getLiveSubscriptions(organizationId)
    );
  }

  override async subscribe(
    uniqueId: string,
    organizationId: string,
    userId: string,
    body: BillingSubscribeDto,
    allowTrial: boolean
  ) {
    const productId = this.getProductId(body.billing, body.period);

    // A subscription of another provider (admin granted, app store) is not
    // touched by Polar events, so the customer would pay for nothing
    const existing =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );
    if (existing && existing.provider !== POLAR_PROVIDER) {
      throw new HttpException(
        `Your subscription is managed by ${existing.provider}`,
        400
      );
    }

    const current = await this.getActiveSubscription(organizationId);
    if (current) {
      return this.changePlan(organizationId, current, productId);
    }

    const checkout = await this.client().checkouts.create({
      products: [productId],
      external_customer_id: organizationId,
      success_url: `${
        process.env['FRONTEND_URL']
      }/launches?onboarding=true&check={CHECKOUT_ID}${
        body.utm ? `&utm_source=${encodeURIComponent(body.utm)}` : ''
      }`,
      return_url: `${process.env['FRONTEND_URL']}/billing?cancel=true`,
      metadata: {
        organizationId,
        userId,
        billing: body.billing,
        period: body.period,
        // Polar metadata values are capped at 500 characters
        ...(body.utm ? { utm: String(body.utm).slice(0, 500) } : {}),
      },
    });

    return { url: checkout.url };
  }

  // Switching plan of a live subscription. When Polar does not allow the switch
  // the customer portal is opened instead, the client treats a response without
  // a url as a plan changed in place.
  private async changePlan(
    organizationId: string,
    current: models.Subscription,
    productId: string
  ) {
    if (current.product_id === productId) {
      return {};
    }

    try {
      await this.client().subscriptions.update(current.id, {
        product_id: productId,
        proration_behavior: 'invoice',
      });
      await this.syncSubscription(organizationId);
    } catch (err) {
      console.error('polar_change_plan_failed', {
        organization_id: organizationId,
        error: (err as Error)?.message,
      });
      return this.portalLink(organizationId);
    }

    return {};
  }

  override async setToCancel(organizationId: string, cancel?: boolean) {
    const subscription = await this.getActiveSubscription(organizationId);
    if (!subscription) {
      throw new BadRequestException('No active subscription found');
    }

    // Toggles when cancel is not given
    const cancelAtPeriodEnd = cancel ?? !subscription.cancel_at_period_end;
    if (cancelAtPeriodEnd === subscription.cancel_at_period_end) {
      const cancelAt = this.cancelAt(subscription);
      return {
        cancel_at: cancelAt ? new Date(cancelAt * 1000) : undefined,
        unchanged: true,
      };
    }

    const updated = await this.client().subscriptions.update(subscription.id, {
      cancel_at_period_end: cancelAtPeriodEnd,
    });
    const cancelAt = this.cancelAt(updated);
    await this._subscriptionService.updateCancelAt(organizationId, cancelAt);

    return { cancel_at: cancelAt ? new Date(cancelAt * 1000) : undefined };
  }

  override async cancelAllSubscriptions(organizationId: string) {
    // Nothing to cancel when Polar is not used at all
    if (!process.env.POLAR_ACCESS_TOKEN) {
      return;
    }

    const polar = this.client();
    for (const subscription of await this.getLiveSubscriptions(
      organizationId
    )) {
      await polar.subscriptions.revoke(subscription.id);
    }
  }

  override async portalLink(organizationId: string) {
    try {
      const session = await this.client().customerSessions.create({
        external_customer_id: organizationId,
        return_url: `${process.env['FRONTEND_URL']}/billing`,
      });
      return { url: session.customer_portal_url };
    } catch (err) {
      if (err instanceof HttpException) {
        throw err;
      }
      console.error('polar_portal_failed', {
        organization_id: organizationId,
        error: (err as Error)?.message,
      });
      throw new BadRequestException('No Polar customer for this organization');
    }
  }

  // Invoices live in the Polar customer portal
  override async getInvoices(
    organizationId: string
  ): Promise<PaymentInvoice[]> {
    return [];
  }

  override async getRenewalDate(organizationId: string) {
    try {
      const subscription = await this.getActiveSubscription(organizationId);
      if (!subscription) {
        return { renewsAt: null, trialing: false };
      }

      const trialing = subscription.status === 'trialing';
      const renewsAt = trialing
        ? subscription.trial_end
        : subscription.current_period_end;
      return { renewsAt: renewsAt ? dayjs(renewsAt).unix() : null, trialing };
    } catch (err) {
      return { renewsAt: null, trialing: false };
    }
  }

  // 2 = subscribed. The webhook can arrive after the customer is redirected
  // back, so the subscription is re-checked against Polar when it is missing.
  override async checkSubscription(
    organizationId: string,
    subscriptionId: string
  ) {
    const found = () =>
      this._subscriptionService.checkSubscription(
        organizationId,
        subscriptionId
      );

    if (await found()) {
      return 2;
    }

    try {
      await this.syncSubscription(organizationId);
    } catch (err) {
      console.error('polar_check_sync_failed', {
        organization_id: organizationId,
        error: (err as Error)?.message,
      });
    }

    return (await found()) ? 2 : 0;
  }
}
