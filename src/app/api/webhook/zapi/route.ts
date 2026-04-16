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

export const maxDuration = 60;

interface ZApiWebhook {
  phone?: string;
  fromMe?: boolean;
  isGroup?: boolean;
  type?: string;
  text?: { message?: string };
  image?: { caption?: string };
  video?: { caption?: string };
  document?: { caption?: string };
  senderName?: string;
  messageId?: string;
  zaapId?: string;
}

export async function POST(request: Request) {
  const body = (await request.json()) as ZApiWebhook;

  if (body.fromMe || body.isGroup) return NextResponse.json({ ok: true });

  const phone = body.phone?.replace(/\D/g, "");
  if (!phone) return NextResponse.json({ ok: true });

  const text =
    body.text?.message ||
    body.image?.caption ||
    body.video?.caption ||
    body.document?.caption ||
    "";

  const externalId = body.zaapId || body.messageId;
  const name = body.senderName || phone;

  // Match inbox by instanceId from query param
  const url = new URL(request.url);
  const instanceId = url.searchParams.get("instanceId");

  const allInboxes = await prisma.inbox.findMany({
    where: { channelType: "WHATSAPP_ZAPI", isActive: true },
  });

  const inbox = instanceId
    ? allInboxes.find((i) => (i.config as Record<string, string>).instanceId === instanceId)
    : allInboxes[0];

  if (!inbox) return NextResponse.json({ error: "No ZAPI inbox found" }, { status: 404 });

  const contact = await findOrCreateContact(phone, name);
  const conversation = await findOrCreateConversation(contact.id, inbox.id);

  if (!text) return NextResponse.json({ ok: true });

  if (externalId) {
    const existing = await prisma.message.findFirst({ where: { externalId } });
    if (existing) return NextResponse.json({ ok: true });
  }

  await createMessage(conversation.id, text, "CONTACT", {
    externalId,
    dispatchToChannel: false,
  });

  if (!conversation.aiEnabled) return NextResponse.json({ ok: true });

  const sessionId = `zapi_${conversation.id}`;
  const status = await prisma.conversationStatus.findUnique({ where: { sessionId } });
  if (status?.locked) return NextResponse.json({ ok: true });

  await prisma.conversationStatus.upsert({
    where: { sessionId },
    update: { locked: true },
    create: { sessionId, locked: true },
  });

  try {
    const settings = await getSettings();
    const aiResponse = await processMessage({
      sessionId,
      conversationId: conversation.id,
      contactId: contact.id,
      messageId: externalId || "",
      phone,
      name,
      message: text,
      isAudio: false,
    });

    if (aiResponse) {
      await sendSplitMessages(conversation.id, aiResponse, settings.typingSpeedWpm ?? 40);
    }
  } finally {
    await prisma.conversationStatus.update({
      where: { sessionId },
      data: { locked: false },
    });
  }

  return NextResponse.json({ ok: true });
}
