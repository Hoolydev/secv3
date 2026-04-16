import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  findOrCreateContact,
  findOrCreateConversation,
  createMessage,
  sendSplitMessages,
} from "@/lib/messaging";
import { processMessage } from "@/lib/ai-engine";
import { getSettings } from "@/lib/settings-server";
import type { Inbox } from "@/generated/prisma/client";

export const maxDuration = 60;

interface MetaMessagingEntry {
  sender: { id: string };
  recipient: { id: string };
  timestamp: number;
  message?: {
    mid: string;
    text?: string;
    attachments?: Array<{
      type: string;
      payload: { url: string };
    }>;
  };
}

interface MetaWebhookBody {
  object: string;
  entry?: Array<{
    id: string;
    time: number;
    messaging?: MetaMessagingEntry[];
  }>;
}

// GET: Webhook verification for Meta platform
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && token === verifyToken) {
    return new Response(challenge || "", { status: 200 });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

// POST: Handle incoming messages from Instagram / Messenger
export async function POST(request: Request) {
  const body = (await request.json()) as MetaWebhookBody;

  if (!body.entry) {
    return NextResponse.json({ ok: true });
  }

  for (const entry of body.entry) {
    const pageId = entry.id;

    if (!entry.messaging) continue;

    for (const event of entry.messaging) {
      if (!event.message) continue;

      const senderPsid = event.sender.id;
      const messageText = event.message.text || "";
      const externalId = event.message.mid;

      // Determine channel type from webhook object field
      const channelType =
        body.object === "instagram" ? "INSTAGRAM" : "MESSENGER";

      // Find inbox by pageId in config
      const allInboxes = await prisma.inbox.findMany({
        where: { channelType, isActive: true },
      });

      const inbox = allInboxes.find((ib: Inbox) => {
        const config = ib.config as Record<string, unknown>;
        return String(config.pageId || "") === pageId;
      });

      if (!inbox) {
        console.warn(
          `[meta] No active ${channelType} inbox found for pageId ${pageId}`
        );
        continue;
      }

      // Use PSID as phone identifier for Meta contacts
      const contact = await findOrCreateContact(senderPsid, senderPsid);
      const conversation = await findOrCreateConversation(
        contact.id,
        inbox.id
      );

      // Dedup check
      if (externalId) {
        const existing = await prisma.message.findFirst({
          where: { externalId },
        });
        if (existing) continue;
      }

      // Save incoming message
      await createMessage(
        conversation.id,
        messageText || "[mensagem sem texto]",
        "CONTACT",
        {
          externalId,
          contentType: "TEXT",
          dispatchToChannel: false,
        }
      );

      // Check if AI is enabled
      if (!conversation.aiEnabled) continue;

      // Lock conversation
      const sessionId = `meta_${conversation.id}`;
      const status = await prisma.conversationStatus.findUnique({
        where: { sessionId },
      });

      if (status?.locked) {
        await prisma.messageQueue.create({
          data: {
            messageId: externalId || "",
            phone: senderPsid,
            message: messageText,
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
        if (!messageText.trim()) continue;

        // Check queued messages
        const queued = await prisma.messageQueue.findMany({
          where: { phone: senderPsid },
          orderBy: { timestamp: "asc" },
        });

        let combinedText = messageText;
        if (queued.length > 0) {
          combinedText = [...queued.map((q) => q.message), messageText].join(
            "\n"
          );
          await prisma.messageQueue.deleteMany({
            where: { phone: senderPsid },
          });
        }

        // Process with AI
        const aiResponse = await processMessage({
          sessionId,
          conversationId: conversation.id,
          contactId: contact.id,
          messageId: externalId || "",
          phone: senderPsid,
          name: contact.name,
          message: combinedText,
          isAudio: false,
        });

        if (!aiResponse) continue;

        // Send response
        const settings = await getSettings();
        await sendSplitMessages(
          conversation.id,
          aiResponse,
          settings.typingSpeedWpm
        );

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
  }

  return NextResponse.json({ ok: true });
}
