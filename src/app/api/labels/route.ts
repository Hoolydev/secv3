import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const labels = await prisma.label.findMany({
    orderBy: { title: "asc" },
  });

  return NextResponse.json(labels);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { title, color } = body;

  if (!title) {
    return NextResponse.json({ error: "Titulo e obrigatorio" }, { status: 400 });
  }

  const label = await prisma.label.create({
    data: {
      title,
      color: color || "#6366f1",
    },
  });

  return NextResponse.json(label, { status: 201 });
}
