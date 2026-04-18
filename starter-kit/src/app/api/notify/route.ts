import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const CLINIC_USER_ID = "clinic-1";

// POST /api/notify — create a notification for a completed scan
export async function POST(req: Request) {
  try {
    const { scanId, status } = await req.json();

    if (!scanId || typeof scanId !== "string") {
      return NextResponse.json({ error: "scanId is required" }, { status: 400 });
    }

    if (status !== "completed") {
      return NextResponse.json({ ok: true });
    }

    const notification = await prisma.notification.create({
      data: {
        userId: CLINIC_USER_ID,
        title:  `Scan ${scanId} ready for review`,
        read:   false,
      },
    });

    return NextResponse.json({ ok: true, notification });
  } catch (err) {
    console.error("Notification API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// GET /api/notify?userId=clinic-1&unread=true — list notifications
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId  = searchParams.get("userId") ?? CLINIC_USER_ID;
    const unread  = searchParams.get("unread");

    const notifications = await prisma.notification.findMany({
      where: {
        userId,
        ...(unread === "true" ? { read: false } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ notifications });
  } catch (err) {
    console.error("Notification GET Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// PATCH /api/notify — mark one or all notifications as read
// Body: { id: string } — single  |  { userId: string, all: true } — bulk
export async function PATCH(req: Request) {
  try {
    const body = await req.json();

    if (body.id) {
      const updated = await prisma.notification.update({
        where: { id: body.id },
        data:  { read: true },
      });
      return NextResponse.json({ ok: true, notification: updated });
    }

    if (body.all && body.userId) {
      const { count } = await prisma.notification.updateMany({
        where: { userId: body.userId, read: false },
        data:  { read: true },
      });
      return NextResponse.json({ ok: true, count });
    }

    return NextResponse.json({ error: "Provide id or { userId, all: true }" }, { status: 400 });
  } catch (err) {
    console.error("Notification PATCH Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
