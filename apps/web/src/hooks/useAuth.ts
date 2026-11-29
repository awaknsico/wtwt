import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as authApi from '@/api/auth';
import type { LoginPayload, RegisterPayload } from '@/api/auth';
import { useAuthStore } from '@/store/authStore';

export function useAuth() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: storeLoading, setUser } = useAuthStore();

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await authApi.getMe();
        return res.user;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (!meQuery.isPending) {
      setUser(meQuery.data ?? null);
    }
  }, [meQuery.data, meQuery.isPending, setUser]);

  const loginMutation = useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: ({ user: loggedInUser }) => {
      setUser(loggedInUser);
      queryClient.setQueryData(['auth', 'me'], loggedInUser);
    },
  });

  const registerMutation = useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: ({ user: registeredUser }) => {
      setUser(registeredUser);
      queryClient.setQueryData(['auth', 'me'], registeredUser);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      setUser(null);
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
  });

  return {
    user,
    isAuthenticated,
    isLoading: meQuery.isPending || storeLoading,
    login: loginMutation.mutateAsync,
    register: registerMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
  };
}
