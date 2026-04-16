"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import type {
  Conversation,
  Contact,
  Inbox,
  Message,
  ConversationLabel,
  Label,
} from "@/generated/prisma/client";

type ConversationWithRelations = Conversation & {
  contact: Contact;
  inbox: Inbox;
  conversationLabels: (ConversationLabel & { label: Label })[];
  messages: Message[];
};

type StatusTab = "OPEN" | "PENDING" | "RESOLVED";

interface ConversationListProps {
  conversations: ConversationWithRelations[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function getRelativeTime(date: Date | string | null): string {
  if (!date) return "";
  const now = Date.now();
  const then = new Date(date).getTime();
  const diffSeconds = Math.round((then - now) / 1000);

  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

  const absDiff = Math.abs(diffSeconds);
  if (absDiff < 60) return rtf.format(diffSeconds, "second");
  if (absDiff < 3600) return rtf.format(Math.round(diffSeconds / 60), "minute");
  if (absDiff < 86400) return rtf.format(Math.round(diffSeconds / 3600), "hour");
  return rtf.format(Math.round(diffSeconds / 86400), "day");
}

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: ConversationListProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<StatusTab>("OPEN");

  const tabs: { label: string; value: StatusTab }[] = [
    { label: "Abertas", value: "OPEN" },
    { label: "Pendentes", value: "PENDING" },
    { label: "Resolvidas", value: "RESOLVED" },
  ];

  const filtered = conversations.filter((c) => {
    const matchesStatus = c.status === activeTab;
    const matchesSearch =
      !search ||
      c.contact.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.contact.phone && c.contact.phone.includes(search));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="p-3 border-b">
        <Input
          placeholder="Buscar conversas..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`flex-1 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.value
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Conversation items */}
      <div className="flex-1 overflow-auto">
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            Nenhuma conversa encontrada
          </div>
        ) : (
          filtered.map((conversation) => {
            const lastMessage = conversation.messages[0];
            const isUnread =
              lastMessage && lastMessage.senderType === "CONTACT";
            const initial = conversation.contact.name
              .charAt(0)
              .toUpperCase();

            return (
              <button
                key={conversation.id}
                onClick={() => onSelect(conversation.id)}
                className={`w-full flex items-start gap-3 p-3 text-left transition-colors hover:bg-muted/50 ${
                  selectedId === conversation.id ? "bg-accent" : ""
                }`}
              >
                {/* Avatar */}
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm">
                  {initial}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm truncate">
                      {conversation.contact.name}
                    </span>
                    <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                      {getRelativeTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                  {conversation.contact.phone && (
                    <p className="text-xs text-muted-foreground">
                      {conversation.contact.phone}
                    </p>
                  )}
                  <div className="flex items-center gap-1 mt-0.5">
                    <p className="text-xs text-muted-foreground truncate flex-1">
                      {lastMessage?.content || "Sem mensagens"}
                    </p>
                    {isUnread && (
                      <span className="flex-shrink-0 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
