import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const CAFE_LAT = -6.29054877320715;
const CAFE_LNG = 106.63303639560576;

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { employeeId, type, latitude, longitude, photoUrl, shiftType } = body;

    if (!employeeId || !type) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    let isOutOfRange = false;
    if (latitude && longitude) {
        const distance = getDistance(latitude, longitude, CAFE_LAT, CAFE_LNG);
        if (distance > 100) {
            isOutOfRange = true;
        }
    }

    const attendance = await prisma.attendance.create({
      data: {
        employeeId,
        type,
        shiftType: shiftType || null,
        latitude,
        longitude,
        photoUrl,
        isOutOfRange
      },
    });

    return NextResponse.json(attendance, { status: 201 });
  } catch (error: any) {
    console.error("Attendance error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');

    let whereClause = {};

    if (fromParam && toParam) {
      const fromDate = new Date(fromParam);
      const toDate = new Date(toParam);
      toDate.setHours(23, 59, 59, 999);
      whereClause = {
        timestamp: {
          gte: fromDate,
          lte: toDate,
        }
      };
    }

    const records = await prisma.attendance.findMany({
      where: whereClause,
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
