"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ConversationHeader } from "@/components/conversations/conversation-header";
import { MessageInput } from "@/components/conversations/message-input";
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

interface ChatViewProps {
  conversationId: string;
}

export function ChatView({ conversationId }: ChatViewProps) {
  const [conversation, setConversation] =
    useState<ConversationWithRelations | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessageTime = useRef<string | null>(null);

  // Fetch conversation details
  const fetchConversation = useCallback(async () => {
    try {
      const res = await fetch(`/api/conversations/${conversationId}`);
      const data = await res.json();
      setConversation(data);
    } catch (err) {
      console.error("Failed to fetch conversation:", err);
    }
  }, [conversationId]);

  // Fetch messages
  const fetchMessages = useCallback(async () => {
    try {
      const url = new URL(
        `/api/conversations/${conversationId}/messages`,
        window.location.origin
      );
      const res = await fetch(url.toString());
      const json = await res.json();
      // Messages come in desc order, reverse for display
      const sorted = [...json.data].reverse();
      setMessages(sorted);
      if (sorted.length > 0) {
        lastMessageTime.current = sorted[sorted.length - 1].createdAt;
      }
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    }
  }, [conversationId]);

  // Poll for new messages
  const pollMessages = useCallback(async () => {
    if (!lastMessageTime.current) return;
    try {
      const url = new URL(
        `/api/conversations/${conversationId}/messages`,
        window.location.origin
      );
      url.searchParams.set("since", lastMessageTime.current);
      const res = await fetch(url.toString());
      const json = await res.json();
      if (json.data.length > 0) {
        const newMessages = [...json.data].reverse();
        setMessages((prev) => [...prev, ...newMessages]);
        lastMessageTime.current =
          newMessages[newMessages.length - 1].createdAt;
      }
    } catch (err) {
      console.error("Failed to poll messages:", err);
    }
  }, [conversationId]);

  useEffect(() => {
    fetchConversation();
    fetchMessages();
    lastMessageTime.current = null;
  }, [conversationId, fetchConversation, fetchMessages]);

  useEffect(() => {
    const interval = setInterval(pollMessages, 2000);
    return () => clearInterval(interval);
  }, [pollMessages]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (content: string) => {
    try {
      const res = await fetch(
        `/api/conversations/${conversationId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        }
      );
      const newMsg = await res.json();
      setMessages((prev) => [...prev, newMsg]);
      lastMessageTime.current = newMsg.createdAt;
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  };

  const handleConversationUpdate = async (
    updates: Record<string, unknown>
  ) => {
    try {
      const res = await fetch(`/api/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const updated = await res.json();
      setConversation(updated);
    } catch (err) {
      console.error("Failed to update conversation:", err);
    }
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center text-muted-foreground">
        Carregando...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <ConversationHeader
        conversation={conversation}
        onUpdate={handleConversationUpdate}
      />

      {/* Messages area */}
      <div className="flex-1 overflow-auto p-4 space-y-3">
        {messages.map((message) => {
          const isContact = message.senderType === "CONTACT";
          return (
            <div
              key={message.id}
              className={`flex ${isContact ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
                  isContact
                    ? "bg-muted text-foreground rounded-bl-sm"
                    : message.senderType === "BOT"
                      ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 rounded-br-sm"
                      : "bg-primary text-primary-foreground rounded-br-sm"
                }`}
              >
                {message.senderType !== "CONTACT" && (
                  <span className="text-[10px] font-medium opacity-70 block mb-0.5">
                    {message.senderType === "BOT" ? "IA" : "Agente"}
                  </span>
                )}
                <p className="whitespace-pre-wrap">{message.content}</p>
                <span className="text-[10px] opacity-50 mt-1 block text-right">
                  {new Date(message.createdAt).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <MessageInput onSend={handleSend} />
    </div>
  );
}
