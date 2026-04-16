import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const columnId = searchParams.get("columnId");

  const where = columnId ? { columnId } : {};

  const cards = await prisma.kanbanCard.findMany({
    where,
    orderBy: { order: "asc" },
    include: {
      conversation: {
        include: {
          contact: true,
        },
      },
    },
  });

  return NextResponse.json(cards);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { columnId, conversationId, order } = body;

  if (!columnId) {
    return NextResponse.json({ error: "columnId e obrigatorio" }, { status: 400 });
  }

  const card = await prisma.kanbanCard.create({
    data: {
      columnId,
      conversationId: conversationId || null,
      order: order ?? 0,
    },
    include: {
      conversation: {
        include: {
          contact: true,
        },
      },
    },
  });

  return NextResponse.json(card, { status: 201 });
}
