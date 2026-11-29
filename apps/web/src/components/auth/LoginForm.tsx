import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { googleAuthRedirect } from '@/api/auth';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const { login, isLoggingIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      navigate('/');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-wtwt-border bg-wtwt-surface p-6 sm:p-8 space-y-6">
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-bold text-wtwt-text">Welcome back</h1>
        <p className="text-sm text-wtwt-muted">Sign in to your WTWT account</p>
      </div>

      {serverError && (
        <div className="rounded-lg border border-wtwt-error/40 bg-wtwt-error/10 px-3 py-2 text-xs text-wtwt-error">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          placeholder="••••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" isLoading={isLoggingIn}>
          Sign in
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
        New to WTWT?{' '}
        <Link to="/register" className="text-wtwt-accent hover:underline font-medium">
          Create an account
        </Link>
      </p>
    </div>
  );
};
