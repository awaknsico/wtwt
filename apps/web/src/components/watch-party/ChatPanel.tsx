import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage } from '@/store/watchPartyStore';
import { formatTimestamp } from '@/utils/format';
import { Button } from '@/components/ui/Button';

export interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  disabled?: boolean;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSend,
  disabled = false,
}) => {
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="flex flex-col h-full min-h-[340px] rounded-xl border border-wtwt-border bg-wtwt-surface overflow-hidden">
      <div className="px-4 py-3 border-b border-wtwt-border">
        <h2 className="text-sm font-semibold text-wtwt-text">Watch Party Chat</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <p className="text-xs text-wtwt-muted text-center py-8">
            Say hello to the room! Messages are timestamped to the film.
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="text-sm space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-wtwt-accent text-xs">
                  {msg.displayName}
                </span>
                <span className="text-[11px] text-wtwt-muted">
                  @{formatTimestamp(msg.videoTimestamp)}
                </span>
              </div>
              <p className="text-wtwt-text text-xs leading-relaxed break-words">
                {msg.text}
              </p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-wtwt-border flex items-center gap-2"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          placeholder={disabled ? 'Connecting...' : 'Drop a reaction...'}
          maxLength={500}
          className="flex-1 h-9 rounded-lg border border-wtwt-border bg-wtwt-dark px-3 text-xs text-wtwt-text placeholder:text-wtwt-muted focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
        />
        <Button type="submit" size="sm" disabled={disabled || !text.trim()}>
          <Send className="h-3.5 w-3.5" />
        </Button>
      </form>
    </div>
  );
};
