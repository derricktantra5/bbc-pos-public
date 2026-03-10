import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { employeeId, type, latitude, longitude, photoUrl } = body;

    if (!employeeId || !type) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const attendance = await prisma.attendance.create({
      data: {
        employeeId,
        type,
        latitude,
        longitude,
        photoUrl,
      },
    });

    return NextResponse.json(attendance, { status: 201 });
  } catch (error: any) {
    console.error("Attendance error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const records = await prisma.attendance.findMany({
      include: {
        employee: true,
      },
      orderBy: {
        timestamp: "desc",
      },
    });
    return NextResponse.json(records);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
