import React from 'react';
import { Crown, Users } from 'lucide-react';
import type { WatchPartyViewer } from '@/store/watchPartyStore';
import { Avatar } from '@/components/ui/Avatar';

export interface ViewerListProps {
  viewers: WatchPartyViewer[];
}

export const ViewerList: React.FC<ViewerListProps> = ({ viewers }) => {
  return (
    <div className="rounded-xl border border-wtwt-border bg-wtwt-surface p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-wtwt-muted flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" />
          Watching Now
        </h3>
        <span className="text-xs font-medium text-wtwt-accent">{viewers.length}</span>
      </div>

      {viewers.length === 0 ? (
        <p className="text-xs text-wtwt-muted">Waiting for viewers to join...</p>
      ) : (
        <ul className="space-y-2">
          {viewers.map((viewer) => (
            <li key={viewer.id} className="flex items-center gap-2.5">
              <Avatar
                src={viewer.avatarUrl}
                name={viewer.displayName}
                size="sm"
              />
              <span className="text-xs text-wtwt-text truncate flex-1">
                {viewer.displayName}
              </span>
              {viewer.isHost && (
                <Crown className="h-3.5 w-3.5 text-wtwt-accent shrink-0" aria-label="Host" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
