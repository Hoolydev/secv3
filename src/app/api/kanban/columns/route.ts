import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const columns = await prisma.kanbanColumn.findMany({
    orderBy: { order: "asc" },
    include: {
      cards: {
        orderBy: { order: "asc" },
        include: {
          conversation: {
            include: {
              contact: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json(columns);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { title, color, order } = body;

  if (!title) {
    return NextResponse.json({ error: "Titulo e obrigatorio" }, { status: 400 });
  }

  const column = await prisma.kanbanColumn.create({
    data: {
      title,
      color: color || "#6366f1",
      order: order ?? 0,
    },
  });

  return NextResponse.json(column, { status: 201 });
}
