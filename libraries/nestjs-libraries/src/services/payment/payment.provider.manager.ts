import { HttpException, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  PaymentPlatform,
  PaymentProviderAbstract,
} from '@gitroom/nestjs-libraries/services/payment/payment.provider.interface';

@Injectable()
export class PaymentProviderManager {
  constructor(private _moduleRef: ModuleRef) {}

  private metadata(): { target: any; provider: string }[] {
    return (
      Reflect.getMetadata('payment-provider', PaymentProviderAbstract) || []
    );
  }

  getProvider(provider: string): PaymentProviderAbstract {
    const found = this.metadata().find((m) => m.provider === provider);

    if (!found) {
      throw new HttpException(`Payment provider ${provider} not found`, 400);
    }

    return this._moduleRef.get(found.target, { strict: false });
  }

  getProviders(): { name: string; provider: PaymentProviderAbstract }[] {
    return this.metadata().map((m) => ({
      name: m.provider,
      provider: this._moduleRef.get(m.target, { strict: false }),
    }));
  }

  // New subscriptions use the provider named by WEB_PAYMENT_PROVIDER (web) or
  // MOBILE_PAYMENT_PROVIDER (mobile), otherwise the first registered provider of the platform
  getDefaultProvider(platform: PaymentPlatform, usePreference = true) {
    const preferred = usePreference
      ? process.env[`${platform.toUpperCase()}_PAYMENT_PROVIDER`] || ''
      : '';
    const providers = this.getProviders().filter(
      (p) => p.provider.platform === platform
    );
    const found = providers.find((p) => p.name === preferred) || providers[0];

    if (preferred && found?.name !== preferred) {
      console.warn(
        `${platform.toUpperCase()}_PAYMENT_PROVIDER "${preferred}" is not a ${platform} provider, using ${
          found?.name
        }`
      );
    }

    if (!found) {
      throw new Error(`No payment provider registered for ${platform}`);
    }

    return found;
  }
}
