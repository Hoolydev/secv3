"use client";

import { useState, useEffect, useCallback } from "react";
import { ConversationList } from "@/components/conversations/conversation-list";
import { ChatView } from "@/components/conversations/chat-view";
import { ContactPanel } from "@/components/conversations/contact-panel";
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

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<
    ConversationWithRelations[]
  >([]);
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | null
  >(null);
  const [showContactPanel, setShowContactPanel] = useState(true);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/conversations");
      const json = await res.json();
      setConversations(json.data);
    } catch (err) {
      console.error("Failed to fetch conversations:", err);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 3000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  const selectedConversation = conversations.find(
    (c) => c.id === selectedConversationId
  );

  return (
    <div className="flex h-full w-full">
      {/* Left panel - Conversation list */}
      <div className="w-80 flex-shrink-0 border-r">
        <ConversationList
          conversations={conversations}
          selectedId={selectedConversationId}
          onSelect={setSelectedConversationId}
        />
      </div>

      {/* Center - Chat view */}
      <div className="flex-1 flex flex-col">
        {selectedConversationId ? (
          <ChatView conversationId={selectedConversationId} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p className="text-lg font-medium">
                Selecione uma conversa
              </p>
              <p className="text-sm mt-1">
                Escolha uma conversa na lista ao lado para visualizar as
                mensagens
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right panel - Contact details */}
      {showContactPanel && selectedConversation && (
        <div className="w-72 flex-shrink-0 border-l">
          <ContactPanel
            contact={selectedConversation.contact}
            onToggle={() => setShowContactPanel(false)}
          />
        </div>
      )}

      {/* Toggle button when panel is hidden */}
      {!showContactPanel && selectedConversation && (
        <button
          onClick={() => setShowContactPanel(true)}
          className="absolute right-2 top-2 text-xs text-muted-foreground hover:text-foreground"
        >
          Mostrar contato
        </button>
      )}
    </div>
  );
}
