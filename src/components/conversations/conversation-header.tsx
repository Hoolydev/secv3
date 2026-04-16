"use client";

import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import type {
  Conversation,
  Contact,
  Inbox,
  ConversationLabel,
  Label,
  ConvoStatus,
} from "@/generated/prisma/client";

type ConversationWithRelations = Conversation & {
  contact: Contact;
  inbox: Inbox;
  conversationLabels: (ConversationLabel & { label: Label })[];
};

interface ConversationHeaderProps {
  conversation: ConversationWithRelations;
  onUpdate: (updates: Record<string, unknown>) => void;
}

const STATUS_OPTIONS: { label: string; value: ConvoStatus }[] = [
  { label: "Aberta", value: "OPEN" },
  { label: "Pendente", value: "PENDING" },
  { label: "Resolvida", value: "RESOLVED" },
];

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  OPEN: "default",
  PENDING: "secondary",
  RESOLVED: "outline",
};

export function ConversationHeader({
  conversation,
  onUpdate,
}: ConversationHeaderProps) {
  const statusLabel =
    STATUS_OPTIONS.find((o) => o.value === conversation.status)?.label ||
    conversation.status;

  return (
    <div className="flex items-center justify-between gap-4 border-b px-4 py-3">
      {/* Left: Contact info */}
      <div className="flex items-center gap-3 min-w-0">
        <div>
          <h2 className="font-semibold text-sm truncate">
            {conversation.contact.name}
          </h2>
          {conversation.contact.phone && (
            <p className="text-xs text-muted-foreground">
              {conversation.contact.phone}
            </p>
          )}
        </div>

        {/* Labels */}
        <div className="flex items-center gap-1 flex-wrap">
          {conversation.conversationLabels.map((cl) => (
            <Badge
              key={cl.labelId}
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
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Status dropdown */}
        <div className="relative">
          <select
            value={conversation.status}
            onChange={(e) => onUpdate({ status: e.target.value })}
            className="appearance-none bg-transparent border rounded-md px-2 py-1 text-xs font-medium cursor-pointer pr-6"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* AI Toggle */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">IA</span>
          <Switch
            checked={conversation.aiEnabled}
            onCheckedChange={(checked: boolean) =>
              onUpdate({ aiEnabled: checked })
            }
            size="sm"
          />
        </div>

        {/* Escalate button */}
        <button
          onClick={() => onUpdate({ status: "PENDING" })}
          className="text-xs px-2 py-1 border rounded-md hover:bg-muted transition-colors"
        >
          Escalar
        </button>

        {/* Reset AI button */}
        <button
          onClick={() => onUpdate({ aiEnabled: false })}
          className="text-xs px-2 py-1 border rounded-md hover:bg-muted transition-colors"
        >
          Resetar IA
        </button>
      </div>
    </div>
  );
}
