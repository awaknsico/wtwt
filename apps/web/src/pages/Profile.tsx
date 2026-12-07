import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera } from 'lucide-react';
import { updateProfile, uploadAvatar } from '@/api/users';
import { useAuth } from '@/hooks/useAuth';
import { useDataSaver } from '@/hooks/useDataSaver';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function Profile() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, logout } = useAuth();
  const { dataSaver, toggleDataSaver } = useDataSaver();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updateMutation = useMutation({
    mutationFn: () => updateProfile({ displayName, bio }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
  });

  const avatarMutation = useMutation({
    mutationFn: (file: File) => uploadAvatar(file),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
  });

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-wtwt-text">Sign in to view your profile</h1>
        <Link to="/login">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <Avatar src={user.avatarUrl} name={user.displayName} size="lg" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) avatarMutation.mutate(file);
              }}
            />
            <button
              type="button"
              aria-label="Upload avatar"
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 rounded-full bg-wtwt-accent p-1.5 text-wtwt-dark shadow hover:opacity-90"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
          <div>
            <h1 className="text-xl font-bold text-wtwt-text">{user.displayName}</h1>
            <p className="text-xs text-wtwt-muted">{user.email}</p>
            <div className="mt-1">
              <Badge variant="accent" className="uppercase">
                {user.tier}
              </Badge>
            </div>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => logout()}>
          Sign out
        </Button>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-wtwt-text">Edit Profile</h2>
        <Input
          label="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-wtwt-text">Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-wtwt-border bg-wtwt-dark p-3 text-sm text-wtwt-text focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
          />
        </div>
        <Button
          size="sm"
          isLoading={updateMutation.isPending}
          onClick={() => updateMutation.mutate()}
        >
          Save changes
        </Button>
      </Card>

      <Card className="p-6 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-wtwt-text">Data Saver Mode</h3>
          <p className="text-xs text-wtwt-muted">
            Use lower-resolution thumbnails and defer YouTube embeds.
          </p>
        </div>
        <Button
          variant={dataSaver ? 'primary' : 'secondary'}
          size="sm"
          onClick={toggleDataSaver}
        >
          {dataSaver ? 'Enabled' : 'Disabled'}
        </Button>
      </Card>
    </div>
  );
}
