import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const threadId = searchParams.get("threadId");
  const scanId = searchParams.get("scanId");

  if (!threadId && !scanId) {
    return NextResponse.json({ error: "Missing threadId or scanId" }, { status: 400 });
  }

  const thread = await prisma.thread.findUnique({
    where: threadId ? { id: threadId } : { scanId: scanId! },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return NextResponse.json({ messages: thread?.messages ?? [] });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { scanId, threadId, content, sender } = body;

    if (!content || !sender) {
      return NextResponse.json({ error: "Missing content or sender" }, { status: 400 });
    }
    if (!scanId && !threadId) {
      return NextResponse.json({ error: "Missing scanId or threadId" }, { status: 400 });
    }

    const thread = scanId
      ? await prisma.thread.upsert({ where: { scanId }, create: { scanId }, update: {} })
      : await prisma.thread.findUniqueOrThrow({ where: { id: threadId } });

    const message = await prisma.message.create({
      data: { threadId: thread.id, content, sender },
    });

    return NextResponse.json({ ok: true, thread, message }, { status: 201 });
  } catch (err) {
    console.error("Messaging API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
