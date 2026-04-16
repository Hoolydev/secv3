import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { title, color } = body;

  const column = await prisma.kanbanColumn.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(color !== undefined && { color }),
    },
  });

  return NextResponse.json(column);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const cardCount = await prisma.kanbanCard.count({
    where: { columnId: id },
  });

  if (cardCount > 0) {
    return NextResponse.json(
      { error: "Nao e possivel excluir coluna com cards. Mova ou remova os cards primeiro." },
      { status: 400 }
    );
  }

  await prisma.kanbanColumn.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
