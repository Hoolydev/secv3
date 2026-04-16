import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const inbox = await prisma.inbox.findUnique({ where: { id } });
  if (!inbox) {
    return NextResponse.json({ error: "Inbox not found" }, { status: 404 });
  }
  return NextResponse.json(inbox);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    config?: Record<string, unknown>;
    isActive?: boolean;
  };

  const existing = await prisma.inbox.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Inbox not found" }, { status: 404 });
  }

  const inbox = await prisma.inbox.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.config !== undefined && {
        config: JSON.parse(JSON.stringify(body.config)),
      }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
    },
  });

  return NextResponse.json(inbox);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const existing = await prisma.inbox.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Inbox not found" }, { status: 404 });
  }

  await prisma.inbox.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
