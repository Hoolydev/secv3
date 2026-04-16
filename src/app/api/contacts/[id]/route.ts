import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const contact = await prisma.contact.findUnique({
    where: { id },
    include: {
      contactLabels: {
        include: { label: true },
      },
      _count: {
        select: { conversations: true },
      },
    },
  });

  if (!contact) {
    return NextResponse.json({ error: "Contato nao encontrado" }, { status: 404 });
  }

  return NextResponse.json(contact);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { name, phone, email, customAttributes } = body;

  const contact = await prisma.contact.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      ...(email !== undefined && { email }),
      ...(customAttributes !== undefined && { customAttributes }),
    },
  });

  return NextResponse.json(contact);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  await prisma.contact.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
