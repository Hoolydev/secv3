import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ConvoStatus } from "@/generated/prisma/client";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: {
      contact: true,
      inbox: true,
      conversationLabels: { include: { label: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });

  if (!conversation) {
    return NextResponse.json(
      { error: "Conversation not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(conversation);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const allowed: Record<string, unknown> = {};
  if (body.status !== undefined) allowed.status = body.status as ConvoStatus;
  if (body.aiEnabled !== undefined) allowed.aiEnabled = Boolean(body.aiEnabled);
  if (body.priority !== undefined) allowed.priority = Number(body.priority);
  if (body.assignee !== undefined) allowed.assignee = body.assignee as string | null;
  if (body.customAttributes !== undefined) {
    allowed.customAttributes = JSON.parse(JSON.stringify(body.customAttributes));
  }

  const conversation = await prisma.conversation.update({
    where: { id },
    data: allowed,
    include: {
      contact: true,
      inbox: true,
      conversationLabels: { include: { label: true } },
    },
  });

  return NextResponse.json(conversation);
}
