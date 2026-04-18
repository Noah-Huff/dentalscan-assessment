import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/scans — persist a completed scan and fire a notification
export async function POST(req: Request) {
  try {
    const scan = await prisma.scan.create({
      data: { status: "completed" },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: "clinic-1",
        title:  `Scan ${scan.id} ready for review`,
        read:   false,
      },
    });

    return NextResponse.json({ ok: true, scan, notification }, { status: 201 });
  } catch (err) {
    console.error("Scans API Error:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
