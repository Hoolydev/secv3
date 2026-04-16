import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { title, color } = body;

  const label = await prisma.label.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(color !== undefined && { color }),
    },
  });

  return NextResponse.json(label);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  await prisma.label.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
