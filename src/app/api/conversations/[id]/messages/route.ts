import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createMessage } from "@/lib/messaging";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const cursor = searchParams.get("cursor");
  const since = searchParams.get("since");

  const where: Record<string, unknown> = { conversationId: id };
  if (since) {
    where.createdAt = { gt: new Date(since) };
  }

  const messages = await prisma.message.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const nextCursor =
    messages.length === 50 ? messages[messages.length - 1].id : null;

  return NextResponse.json({ data: messages, nextCursor });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { content } = body as { content: string };

  if (!content) {
    return NextResponse.json(
      { error: "content is required" },
      { status: 400 }
    );
  }

  const message = await createMessage(id, content, "AGENT");

  return NextResponse.json(message, { status: 201 });
}
