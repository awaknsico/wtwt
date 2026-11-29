import { apiFetch } from './client';

export interface SubscriptionPlan {
  id: string;
  name: string;
  tier: 'free' | 'premium' | 'filmmaker';
  interval: 'weekly' | 'monthly' | 'annual';
  amountKobo: number;
  features: string[];
}

export interface SubscriptionStatus {
  tier: 'free' | 'premium' | 'filmmaker';
  status: 'active' | 'cancelled' | 'past_due' | 'none';
  currentPeriodEnd?: string | null;
}

export function getPlans(): Promise<{ plans: SubscriptionPlan[] }> {
  return apiFetch<{ plans: SubscriptionPlan[] }>('/api/subscriptions/plans');
}

export function initializePayment(
  planId: string
): Promise<{ authorizationUrl: string; reference: string }> {
  return apiFetch<{ authorizationUrl: string; reference: string }>(
    '/api/subscriptions/initialize',
    {
      method: 'POST',
      body: { planId },
    }
  );
}

export function getStatus(): Promise<SubscriptionStatus> {
  return apiFetch<SubscriptionStatus>('/api/subscriptions/status');
}

export function cancelSubscription(): Promise<void> {
  return apiFetch<void>('/api/subscriptions/cancel', {
    method: 'POST',
  });
}
