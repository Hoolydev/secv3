"use client";

import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

interface KanbanCardData {
  id: string;
  order: number;
  summary: string | null;
  conversationId: string | null;
  conversation: {
    id: string;
    lastMessageAt: string | null;
    contact: {
      id: string;
      name: string;
      phone: string | null;
    };
    conversationLabels?: Array<{
      label: { id: string; title: string; color: string };
    }>;
    messages?: Array<{ content: string | null }>;
  } | null;
}

interface KanbanCardProps {
  card: KanbanCardData;
  onDragStart: (cardId: string) => void;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export function KanbanCard({ card, onDragStart }: KanbanCardProps) {
  const router = useRouter();
  const contact = card.conversation?.contact;
  const lastMessage = card.conversation?.messages?.[0]?.content;
  const labels = card.conversation?.conversationLabels || [];

  function handleClick() {
    if (card.conversationId) {
      router.push(`/conversations?id=${card.conversationId}`);
    }
  }

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        onDragStart(card.id);
      }}
      onClick={handleClick}
      className="bg-card border rounded-lg p-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow space-y-1.5"
    >
      {/* Contact name */}
      <div className="font-medium text-sm truncate">
        {contact?.name || "Sem contato"}
      </div>

      {/* Phone */}
      {contact?.phone && (
        <div className="text-xs text-muted-foreground">{contact.phone}</div>
      )}

      {/* Last message snippet */}
      {lastMessage && (
        <p className="text-xs text-muted-foreground line-clamp-2">{lastMessage}</p>
      )}

      {/* AI summary */}
      {card.summary && (
        <p className="text-xs italic text-muted-foreground line-clamp-2">
          {card.summary}
        </p>
      )}

      {/* Labels + time */}
      <div className="flex items-center justify-between gap-1 pt-1">
        <div className="flex flex-wrap gap-1">
          {labels.map((cl) => (
            <Badge
              key={cl.label.id}
              variant="secondary"
              className="text-[10px] px-1.5 py-0"
              style={{
                backgroundColor: cl.label.color + "20",
                color: cl.label.color,
              }}
            >
              {cl.label.title}
            </Badge>
          ))}
        </div>
        {card.conversation?.lastMessageAt && (
          <span className="text-[10px] text-muted-foreground shrink-0">
            {timeAgo(card.conversation.lastMessageAt)}
          </span>
        )}
      </div>
    </div>
  );
}
