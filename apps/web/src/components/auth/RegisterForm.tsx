import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { googleAuthRedirect } from '@/api/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const registerSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export const RegisterForm: React.FC = () => {
  const navigate = useNavigate();
  const { register: registerUser, isRegistering } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerUser(values);
      navigate('/');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to create account');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-wtwt-border bg-wtwt-surface p-6 sm:p-8 space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-bold text-wtwt-text">Join WTWT</h1>
        <p className="text-sm text-wtwt-muted">
          Curated indie cinema &amp; watch parties for the culture
        </p>
      </div>

      {serverError && (
        <div className="rounded-lg border border-wtwt-error/40 bg-wtwt-error/10 px-3 py-2 text-xs text-wtwt-error">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Display name"
          type="text"
          placeholder="Chidi Obi"
          error={errors.displayName?.message}
          {...register('displayName')}
        />
        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          placeholder="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" isLoading={isRegistering}>
          Create account
        </Button>
      </form>

      <div className="relative flex items-center justify-center">
        <span className="h-px w-full bg-wtwt-border" />
        <span className="bg-wtwt-surface px-3 text-xs text-wtwt-muted">or</span>
        <span className="h-px w-full bg-wtwt-border" />
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => googleAuthRedirect()}
      >
        Continue with Google / YouTube
      </Button>

      <p className="text-center text-xs text-wtwt-muted">
        Already have an account?{' '}
        <Link to="/login" className="text-wtwt-accent hover:underline font-medium">
          Sign in
        </Link>
      </p>
    </div>
  );
};
