import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";

  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { phone: { contains: search, mode: "insensitive" as const } },
          { email: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  const contacts = await prisma.contact.findMany({
    where,
    include: {
      contactLabels: {
        include: { label: true },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return NextResponse.json(contacts);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { name, phone, email } = body;

  if (!name) {
    return NextResponse.json({ error: "Nome e obrigatorio" }, { status: 400 });
  }

  const contact = await prisma.contact.create({
    data: { name, phone: phone || null, email: email || null },
  });

  return NextResponse.json(contact, { status: 201 });
}
