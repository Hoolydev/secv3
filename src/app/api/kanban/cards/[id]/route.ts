import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { summary, customFields } = body;

  const card = await prisma.kanbanCard.update({
    where: { id },
    data: {
      ...(summary !== undefined && { summary }),
      ...(customFields !== undefined && { customFields }),
    },
  });

  return NextResponse.json(card);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  await prisma.kanbanCard.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
