import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { getCircles, joinCircle, leaveCircle } from '@/api/circles';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

export default function Circles() {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['circles'],
    queryFn: () => getCircles(),
  });

  const joinMutation = useMutation({
    mutationFn: (id: string) => joinCircle(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circles'] }),
  });

  const leaveMutation = useMutation({
    mutationFn: (id: string) => leaveCircle(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['circles'] }),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-wtwt-text">Film Circles</h1>
        <p className="text-sm text-wtwt-muted">
          Thematic communities for Nollywood classics, indie shorts, and African cinema.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(data?.circles ?? []).map((circle) => (
            <Card key={circle.id} className="p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-wtwt-text">{circle.name}</h2>
                <p className="text-xs text-wtwt-muted line-clamp-3">
                  {circle.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-wtwt-border">
                <span className="inline-flex items-center gap-1 text-xs text-wtwt-muted">
                  <Users className="h-3.5 w-3.5" />
                  {circle.memberCount} members
                </span>
                {isAuthenticated && (
                  <Button
                    size="sm"
                    variant={circle.isMember ? 'secondary' : 'primary'}
                    onClick={() =>
                      circle.isMember
                        ? leaveMutation.mutate(circle.id)
                        : joinMutation.mutate(circle.id)
                    }
                  >
                    {circle.isMember ? 'Joined' : 'Join'}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
