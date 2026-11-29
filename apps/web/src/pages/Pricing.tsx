import { useState } from 'react';
import { Check } from 'lucide-react';
import { initializePayment } from '@/api/subscriptions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { formatNaira } from '@/utils/format';

type BillingInterval = 'weekly' | 'monthly' | 'annual';

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    description: 'Explore curated cinema with ad support.',
    prices: { weekly: 0, monthly: 0, annual: 0 },
    features: [
      'Browse full curated catalog',
      'Watch YouTube embeds',
      'Join up to 3 Circles',
      'Write film reviews',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    description: 'Ad-free cinema & live Watch Parties.',
    featured: true,
    prices: { weekly: 50000, monthly: 150000, annual: 1500000 },
    features: [
      'Everything in Free, ad-free',
      'Unlimited Circles',
      'Create Watch Parties (10 viewers)',
      'Personalized recommendations & watch history',
    ],
  },
  {
    id: 'filmmaker',
    name: 'Filmmaker',
    description: 'Built for indie creators & premieres.',
    prices: { weekly: 100000, monthly: 300000, annual: 3000000 },
    features: [
      'Everything in Premium',
      'Host Premiere Watch Parties (50 viewers)',
      'Verified filmmaker badge',
      'Priority IP submission review & analytics',
    ],
  },
];

export default function Pricing() {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const handleCheckout = async (planId: string) => {
    if (planId === 'free') return;
    setLoadingPlan(planId);
    try {
      const { authorizationUrl } = await initializePayment(`${planId}-${interval}`);
      window.location.href = authorizationUrl;
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 space-y-8">
      <div className="text-center space-y-3">
        <h1 className="text-3xl font-bold text-wtwt-text">Simple Naira Pricing</h1>
        <p className="text-sm text-wtwt-muted">
          Pay weekly, monthly, or annually via Paystack. Cancel anytime.
        </p>

        <div className="inline-flex rounded-lg border border-wtwt-border bg-wtwt-surface p-1">
          {(['weekly', 'monthly', 'annual'] as BillingInterval[]).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setInterval(opt)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                interval === opt
                  ? 'bg-wtwt-accent text-wtwt-dark'
                  : 'text-wtwt-muted hover:text-wtwt-text'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PLANS.map((plan) => (
          <Card
            key={plan.id}
            className={`p-6 flex flex-col justify-between space-y-6 ${
              plan.featured ? 'border-wtwt-accent ring-1 ring-wtwt-accent/40' : ''
            }`}
          >
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-wtwt-text">{plan.name}</h2>
                <p className="text-xs text-wtwt-muted mt-1">{plan.description}</p>
              </div>

              <div className="text-3xl font-bold text-wtwt-accent">
                {plan.prices[interval] === 0
                  ? '₦0'
                  : formatNaira(plan.prices[interval])}
                {plan.prices[interval] > 0 && (
                  <span className="text-xs font-normal text-wtwt-muted">
                    /{interval === 'weekly' ? 'wk' : interval === 'monthly' ? 'mo' : 'yr'}
                  </span>
                )}
              </div>

              <ul className="space-y-2.5 text-xs text-wtwt-text">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-wtwt-green shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Button
              variant={plan.featured ? 'primary' : 'secondary'}
              className="w-full"
              isLoading={loadingPlan === plan.id}
              disabled={plan.id === 'free'}
              onClick={() => handleCheckout(plan.id)}
            >
              {plan.id === 'free' ? 'Current Free Tier' : `Choose ${plan.name}`}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
