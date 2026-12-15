-- Add purchased extra Instagram/Facebook (Meta) channel slots to Subscription
ALTER TABLE "Subscription" ADD COLUMN IF NOT EXISTS "extraMetaChannels" INTEGER NOT NULL DEFAULT 0;
