// The billing screens (plans, checkout, portal) are shown when Stripe is
// configured or when BILLING_UI_ENABLED=true, so a deployment billing only
// through another provider (Polar) can open them without Stripe keys
export const isBillingEnabledServerSide = () => {
  return (
    !!process.env.STRIPE_PUBLISHABLE_KEY ||
    process.env.BILLING_UI_ENABLED === 'true'
  );
};
