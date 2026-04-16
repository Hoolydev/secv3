import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { columnId, order } = body;

  if (!columnId) {
    return NextResponse.json({ error: "columnId e obrigatorio" }, { status: 400 });
  }

  const card = await prisma.kanbanCard.update({
    where: { id },
    data: {
      columnId,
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

  return NextResponse.json(card);
}
