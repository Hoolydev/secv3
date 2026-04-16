import { prisma } from "@/lib/prisma";
import { getAdapter } from "@/lib/channels";
import { getSettings } from "@/lib/settings-server";
import type { SenderType, MessageContentType, ConvoStatus } from "@/generated/prisma/client";
import OpenAI from "openai";
import { getCredential } from "@/lib/settings-server";
import { eventBus } from "@/lib/event-bus";

// ============================================
// Message Operations
// ============================================

export async function createMessage(
  conversationId: string,
  content: string,
  senderType: SenderType,
  options?: {
    contentType?: MessageContentType;
    attachments?: unknown[];
    senderId?: string;
    externalId?: string;
    metadata?: unknown;
    dispatchToChannel?: boolean;
  }
) {
  const msg = await prisma.message.create({
    data: {
      conversationId,
      content,
      senderType,
      contentType: options?.contentType || "TEXT",
      attachments: options?.attachments
        ? JSON.parse(JSON.stringify(options.attachments))
        : undefined,
      senderId: options?.senderId,
      externalId: options?.externalId,
      metadata: options?.metadata
        ? JSON.parse(JSON.stringify(options.metadata))
        : undefined,
    },
  });

  // Update conversation lastMessageAt
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { lastMessageAt: new Date() },
  });

  // Emit real-time event
  eventBus.emit({
    type: "message:created",
    payload: { conversationId, messageId: msg.id, senderType, content: content.slice(0, 100) },
    timestamp: Date.now(),
  });

  // Dispatch to external channel if needed
  if (
    (options?.dispatchToChannel ?? true) &&
    (senderType === "BOT" || senderType === "AGENT")
  ) {
    await dispatchToChannel(conversationId, content, options?.contentType || "TEXT", options?.attachments);
  }

  return msg;
}

async function dispatchToChannel(
  conversationId: string,
  content: string,
  contentType: MessageContentType,
  attachments?: unknown[]
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { inbox: true, contact: true },
  });
  if (!conversation || !conversation.contact.phone) return;

  const adapter = getAdapter(conversation.inbox.channelType);
  if (!adapter) return;

  const config = conversation.inbox.config as Record<string, unknown>;

  if (contentType === "TEXT" || contentType === "REACTION") {
    await adapter.sendText(conversation.contact.phone, content, config);
  } else if (attachments && Array.isArray(attachments) && attachments.length > 0) {
    const att = attachments[0] as { data?: string; mimeType?: string };
    if (att.data) {
      const buffer = Buffer.from(att.data, "base64");
      await adapter.sendMedia(
        conversation.contact.phone,
        new Uint8Array(buffer),
        att.mimeType || "application/octet-stream",
        content || undefined,
        config
      );
    }
  }
}

// ============================================
// Label Operations
// ============================================

export async function addConversationLabels(
  conversationId: string,
  labelTitles: string[]
) {
  for (const title of labelTitles) {
    const label = await prisma.label.upsert({
      where: { title },
      update: {},
      create: { title },
    });

    await prisma.conversationLabel.upsert({
      where: {
        conversationId_labelId: { conversationId, labelId: label.id },
      },
      update: {},
      create: { conversationId, labelId: label.id },
    });
  }
}

export async function getConversationLabels(conversationId: string) {
  const cls = await prisma.conversationLabel.findMany({
    where: { conversationId },
    include: { label: true },
  });
  return cls.map((cl) => cl.label);
}

// ============================================
// Contact Operations
// ============================================

export async function findOrCreateContact(phone: string, name?: string) {
  const cleanPhone = phone.replace(/\D/g, "");

  let contact = await prisma.contact.findFirst({
    where: {
      OR: [{ phone: cleanPhone }, { phone: `+${cleanPhone}` }],
    },
  });

  if (!contact) {
    // Try without 9th digit (Brazilian format)
    if (cleanPhone.length === 13) {
      const phoneNo9 = cleanPhone.slice(0, 4) + cleanPhone.slice(5);
      contact = await prisma.contact.findFirst({
        where: { phone: phoneNo9 },
      });
    }
  }

  if (!contact) {
    contact = await prisma.contact.create({
      data: { name: name || cleanPhone, phone: cleanPhone },
    });
  }

  return contact;
}

export async function getContact(contactId: string) {
  return prisma.contact.findUnique({
    where: { id: contactId },
    include: { contactLabels: { include: { label: true } } },
  });
}

export async function updateContact(
  contactId: string,
  data: {
    name?: string;
    phone?: string;
    email?: string;
    avatarUrl?: string;
    customAttributes?: Record<string, unknown>;
  }
) {
  const { customAttributes, ...rest } = data;

  if (customAttributes) {
    const current = await prisma.contact.findUnique({ where: { id: contactId } });
    const currentAttrs = (current?.customAttributes as Record<string, unknown>) || {};
    const merged = { ...currentAttrs, ...customAttributes };
    return prisma.contact.update({
      where: { id: contactId },
      data: {
        ...rest,
        customAttributes: JSON.parse(JSON.stringify(merged)),
      },
    });
  }

  return prisma.contact.update({
    where: { id: contactId },
    data: rest,
  });
}

export async function searchContacts(query: string) {
  return prisma.contact.findMany({
    where: {
      OR: [
        { phone: { contains: query } },
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ],
    },
    take: 20,
  });
}

// ============================================
// Conversation Operations
// ============================================

export async function findOrCreateConversation(
  contactId: string,
  inboxId: string
) {
  // Find existing open conversation
  let conversation = await prisma.conversation.findFirst({
    where: {
      contactId,
      inboxId,
      status: { in: ["OPEN", "PENDING"] },
    },
    include: { contact: true, inbox: true },
  });

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: { contactId, inboxId },
      include: { contact: true, inbox: true },
    });
  }

  return conversation;
}

export async function getConversationWithDetails(id: string) {
  return prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: true,
      inbox: true,
      conversationLabels: { include: { label: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
}

export async function getConversationMessages(
  conversationId: string,
  cursor?: string,
  limit: number = 50
) {
  return prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: limit,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
}

export async function getContactConversations(contactId: string) {
  return prisma.conversation.findMany({
    where: { contactId },
    include: {
      inbox: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { lastMessageAt: "desc" },
  });
}

export async function updateConversationStatus(
  id: string,
  status: ConvoStatus
) {
  return prisma.conversation.update({
    where: { id },
    data: { status },
  });
}

export async function toggleAI(conversationId: string, enabled: boolean) {
  return prisma.conversation.update({
    where: { id: conversationId },
    data: { aiEnabled: enabled },
  });
}

// ============================================
// Reaction
// ============================================

export async function addReaction(
  messageId: string,
  emoji: string,
  senderType: SenderType
) {
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg) return;

  const metadata = (msg.metadata as Record<string, unknown>) || {};
  const reactions = (metadata.reactions as Array<{ emoji: string; senderType: string }>) || [];
  reactions.push({ emoji, senderType });
  metadata.reactions = reactions;

  return prisma.message.update({
    where: { id: messageId },
    data: { metadata: JSON.parse(JSON.stringify(metadata)) },
  });
}

// ============================================
// Typing
// ============================================

export async function emitTypingEvent(
  conversationId: string,
  on: boolean
) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { inbox: true, contact: true },
  });
  if (!conversation || !conversation.contact.phone) return;

  const adapter = getAdapter(conversation.inbox.channelType);
  if (!adapter) return;

  const config = conversation.inbox.config as Record<string, unknown>;
  await adapter.sendTyping(conversation.contact.phone, on, config);
}

// ============================================
// Split & Send Messages (typing simulation)
// ============================================

export async function sendSplitMessages(
  conversationId: string,
  text: string,
  wpm: number
) {
  const parts = await splitMessageAI(text);

  for (const part of parts) {
    await emitTypingEvent(conversationId, true);

    const words = part.split(/\s+/).length;
    const delayMs = Math.min((words / wpm) * 60000, 5000);
    await new Promise((r) => setTimeout(r, delayMs));

    await createMessage(conversationId, part, "BOT");
    await emitTypingEvent(conversationId, false);

    await new Promise((r) => setTimeout(r, 500));
  }
}

async function splitMessageAI(text: string): Promise<string[]> {
  try {
    const cred = await getCredential("openai");
    if (!cred?.apiKey) return [text];
    const settings = await getSettings();
    const openai = new OpenAI({ apiKey: cred.apiKey });

    const response = await openai.chat.completions.create({
      model: settings.auxiliaryModel,
      messages: [
        {
          role: "system",
          content:
            "Divida a mensagem em multiplas mensagens curtas como no WhatsApp. Retorne um JSON {\"messages\": [...]}. Nao altere o conteudo.",
        },
        { role: "user", content: text },
      ],
      response_format: { type: "json_object" },
    });

    const parsed = JSON.parse(response.choices[0].message.content || "{}");
    return parsed.messages || [text];
  } catch {
    return [text];
  }
}
