import type { SubscriptionTier } from './user';

/**
 * Recurring billing cadence for a subscription plan.
 */
export type BillingPeriod = 'weekly' | 'monthly' | 'annual';

/**
 * Subscription plan definition.
 */
export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  tier: SubscriptionTier;
  billing_period: BillingPeriod;
  price_cents: number;
  currency: string;
  features: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Active or historical user subscription record.
 */
export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  tier: SubscriptionTier;
  status: 'active' | 'canceled' | 'past_due' | 'expired' | 'trialing';
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  provider_subscription_id: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Individual payment transaction record.
 */
export interface PaymentTransaction {
  id: string;
  user_id: string;
  subscription_id: string | null;
  amount_cents: number;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  provider: string;
  provider_transaction_id: string | null;
  created_at: string;
}
