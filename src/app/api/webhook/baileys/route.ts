import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  findOrCreateContact,
  findOrCreateConversation,
  createMessage,
  sendSplitMessages,
} from "@/lib/messaging";
import { processMessage, transcribeAudio } from "@/lib/ai-engine";
import { getSettings } from "@/lib/settings-server";
import type { Inbox } from "@/generated/prisma/client";

export const maxDuration = 60;

interface BaileysMessage {
  key: {
    remoteJid: string;
    id: string;
    fromMe?: boolean;
  };
  pushName?: string;
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
    audioMessage?: { mimetype?: string };
    imageMessage?: { caption?: string };
    videoMessage?: { caption?: string };
    documentMessage?: { caption?: string };
  };
}

interface BaileysWebhookBody {
  event?: string;
  data?: BaileysMessage | BaileysMessage[];
}

function extractMessageText(msg: BaileysMessage): string {
  const m = msg.message;
  if (!m) return "";
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ""
  );
}

function extractPhone(remoteJid: string): string {
  // remoteJid format: 5511999999999@s.whatsapp.net
  return remoteJid.replace(/@.*$/, "");
}

export async function POST(request: Request) {
  const body = (await request.json()) as BaileysWebhookBody;

  // Normalize to array of messages
  const messages = Array.isArray(body.data)
    ? body.data
    : body.data
      ? [body.data]
      : [];

  for (const msg of messages) {
    // Skip outgoing messages
    if (msg.key.fromMe) continue;

    const phone = extractPhone(msg.key.remoteJid);
    const name = msg.pushName || phone;
    const externalId = msg.key.id;

    // Find the inbox matching this phone number
    const allInboxes = await prisma.inbox.findMany({
      where: { channelType: "WHATSAPP_BAILEYS", isActive: true },
    });

    const inbox = allInboxes.find((ib: Inbox) => {
      const config = ib.config as Record<string, unknown>;
      const inboxPhone = String(config.phoneNumber || "").replace(/\D/g, "");
      // Match if the remoteJid's area code belongs to this inbox
      // or simply pick the first active baileys inbox
      return !!inboxPhone;
    });

    if (!inbox) {
      console.warn("[baileys] No active WHATSAPP_BAILEYS inbox found");
      continue;
    }

    const config = inbox.config as Record<string, string>;

    // Find or create contact and conversation
    const contact = await findOrCreateContact(phone, name);
    const conversation = await findOrCreateConversation(contact.id, inbox.id);

    // Dedup check
    if (externalId) {
      const existing = await prisma.message.findFirst({
        where: { externalId },
      });
      if (existing) continue;
    }

    // Extract text content
    let messageText = extractMessageText(msg);

    // Handle audio messages
    const isAudio = !!msg.message?.audioMessage;
    if (isAudio && config.apiUrl) {
      try {
        const audioRes = await fetch(
          `${config.apiUrl}/media/${externalId}`,
          {
            headers: config.apiKey
              ? { Authorization: `Bearer ${config.apiKey}` }
              : {},
          }
        );
        if (audioRes.ok) {
          const audioBuffer = await audioRes.arrayBuffer();
          const blob = new Blob([audioBuffer], {
            type: msg.message?.audioMessage?.mimetype || "audio/ogg",
          });
          const audioUrl = URL.createObjectURL(blob);
          messageText = await transcribeAudio(audioUrl);
        }
      } catch (err) {
        console.error("[baileys] Failed to download/transcribe audio:", err);
      }
    }

    // Save incoming message
    await createMessage(conversation.id, messageText || "[mensagem sem texto]", "CONTACT", {
      externalId,
      contentType: isAudio ? "AUDIO" : "TEXT",
      dispatchToChannel: false,
    });

    // Check if AI is enabled for this conversation
    if (!conversation.aiEnabled) continue;

    // Lock conversation
    const sessionId = `baileys_${conversation.id}`;
    const status = await prisma.conversationStatus.findUnique({
      where: { sessionId },
    });

    if (status?.locked) {
      await prisma.messageQueue.create({
        data: {
          messageId: externalId || "",
          phone,
          message: messageText || "",
          timestamp: new Date(),
        },
      });
      continue;
    }

    await prisma.conversationStatus.upsert({
      where: { sessionId },
      update: { locked: true },
      create: { sessionId, locked: true },
    });

    try {
      if (!messageText?.trim()) continue;

      // Check queued messages and combine
      const queued = await prisma.messageQueue.findMany({
        where: { phone },
        orderBy: { timestamp: "asc" },
      });
      if (queued.length > 0) {
        messageText = [...queued.map((q) => q.message), messageText].join("\n");
        await prisma.messageQueue.deleteMany({ where: { phone } });
      }

      // Process with AI
      const aiResponse = await processMessage({
        sessionId,
        conversationId: conversation.id,
        contactId: contact.id,
        messageId: externalId || "",
        phone,
        name,
        message: messageText,
        isAudio,
      });

      if (!aiResponse) continue;

      // Send response via split messages
      const settings = await getSettings();
      await sendSplitMessages(conversation.id, aiResponse, settings.typingSpeedWpm);

      // Update follow-up status
      await prisma.conversationStatus.update({
        where: { sessionId },
        data: { awaitingFollowup: true, followupCount: 0 },
      });
    } finally {
      // Unlock conversation
      await prisma.conversationStatus.update({
        where: { sessionId },
        data: { locked: false },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
