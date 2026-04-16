import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ConvoStatus } from "@/generated/prisma/client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as ConvoStatus | null;
  const inboxId = searchParams.get("inboxId");
  const search = searchParams.get("search");
  const since = searchParams.get("since");
  const cursor = searchParams.get("cursor");

  const where: Record<string, unknown> = {};

  if (status) {
    where.status = status;
  }
  if (inboxId) {
    where.inboxId = inboxId;
  }
  if (since) {
    where.lastMessageAt = { gte: new Date(since) };
  }
  if (search) {
    where.contact = {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { email: { contains: search, mode: "insensitive" } },
      ],
    };
  }

  const conversations = await prisma.conversation.findMany({
    where,
    include: {
      contact: true,
      inbox: true,
      conversationLabels: { include: { label: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { lastMessageAt: { sort: "desc", nulls: "last" } },
    take: 50,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const nextCursor =
    conversations.length === 50
      ? conversations[conversations.length - 1].id
      : null;

  return NextResponse.json({ data: conversations, nextCursor });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { contactId, inboxId } = body as {
    contactId: string;
    inboxId: string;
  };

  if (!contactId || !inboxId) {
    return NextResponse.json(
      { error: "contactId and inboxId are required" },
      { status: 400 }
    );
  }

  const conversation = await prisma.conversation.create({
    data: { contactId, inboxId },
    include: {
      contact: true,
      inbox: true,
      conversationLabels: { include: { label: true } },
    },
  });

  return NextResponse.json(conversation, { status: 201 });
}
