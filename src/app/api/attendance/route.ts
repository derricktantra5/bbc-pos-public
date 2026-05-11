export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendWhatsappMessage, sendWhatsappMedia } from "@/lib/fonnte";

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

/** Parse "HH:MM" string into total minutes since midnight */
function timeStrToMinutes(timeStr: string): number {
    const [h, m] = timeStr.split(":").map(Number);
    return h * 60 + m;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { employeeId, type, latitude, longitude, photoUrl, shiftType, shiftTemplateId } = body;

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

    let resolvedShiftTemplateId: string | null = shiftTemplateId || null;
    let resolvedScheduledShiftId: string | null = null;
    let lateMinutes = 0;
    let latePenalty = 0;
    let isLate = false;

    if (type === "CLOCK_IN") {
        const now = new Date();
        const todayStart = new Date(now);
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date(now);
        todayEnd.setHours(23, 59, 59, 999);

        // 1. PRIORITY: resolve shiftTemplate by selected shiftType name
        // Barista's selection always takes priority over ScheduledShift
        if (shiftType) {
            const tmplByName = await prisma.shiftTemplate.findFirst({
                where: { name: shiftType, isActive: true },
            });
            if (tmplByName) resolvedShiftTemplateId = tmplByName.id;
        }

        // 2. Find matching ScheduledShift for employee today (for tracking, not overriding template)
        const scheduledShift = await prisma.scheduledShift.findFirst({
            where: {
                employeeId,
                scheduledDate: { gte: todayStart, lte: todayEnd },
                status: { in: ["SCHEDULED", "COVERED"] },
            },
            include: { shiftTemplate: true },
        });

        if (scheduledShift) {
            resolvedScheduledShiftId = scheduledShift.id;
            // Only use ScheduledShift template if no shiftType was selected
            if (!resolvedShiftTemplateId) {
                resolvedShiftTemplateId = scheduledShift.shiftTemplateId;
            }
        }

        // 2. Resolve shift template (from body or scheduled shift)
        let shiftTemplate = null;
        if (resolvedShiftTemplateId) {
            shiftTemplate = await prisma.shiftTemplate.findUnique({
                where: { id: resolvedShiftTemplateId },
            });
        }

        // 3. Calculate late minutes (Jakarta timezone aware)
        if (shiftTemplate) {
            // Build scheduled start time in Jakarta (UTC+7)
            const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
            const nowJakarta = new Date(now.getTime() + JAKARTA_OFFSET_MS);
            const todayJakartaStr = nowJakarta.toISOString().split("T")[0]; // YYYY-MM-DD in Jakarta

            const startMinutes = timeStrToMinutes(shiftTemplate.startTime);
            const startHour = Math.floor(startMinutes / 60);
            const startMin = startMinutes % 60;

            // Create the scheduled start time as UTC equivalent of Jakarta time
            // e.g., shift at 16:30 Jakarta = 09:30 UTC
            const scheduledDateTime = new Date(
                `${todayJakartaStr}T${String(startHour).padStart(2, "0")}:${String(startMin).padStart(2, "0")}:00+07:00`
            );

            const diffMs = now.getTime() - scheduledDateTime.getTime();
            const rawLateMinutes = Math.floor(diffMs / 60000);
            const toleranceMinutes = shiftTemplate.lateToleranceMinutes || 0;
            lateMinutes = Math.max(0, rawLateMinutes - toleranceMinutes);
            isLate = lateMinutes > 0;

            // 4. Find matching late penalty rule
            if (lateMinutes > 0) {
                const penaltyRule = await prisma.latePenaltyRule.findFirst({
                    where: {
                        minMinutes: { lte: lateMinutes },
                        OR: [
                            { maxMinutes: null },
                            { maxMinutes: { gte: lateMinutes } },
                        ],
                    },
                    orderBy: { minMinutes: "desc" },
                });
                latePenalty = penaltyRule?.penaltyAmount || 0;
            }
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
        isOutOfRange,
        isLate,
        shiftTemplateId: resolvedShiftTemplateId,
        scheduledShiftId: resolvedScheduledShiftId,
        lateMinutes,
        latePenalty,
      },
      include: { employee: true },
    });

    // Send WA notification to barista group (fire-and-forget, CLOCK_IN only)
    if (type === "CLOCK_IN" && attendance.employee) {
      const name = attendance.employee.name;
      const jakartaTime = new Date(attendance.timestamp.getTime() + 7 * 60 * 60 * 1000);
      const timeStr = jakartaTime.toISOString().slice(11, 16); // HH:MM Jakarta
      const shiftLabel = shiftType || "—";

      let lines: string[];
      if (attendance.isLate) {
        const lateInfo = `⚠️ ${name} clocked in (LATE ${attendance.lateMinutes} min)`;
        const penaltyInfo = attendance.latePenalty > 0 ? ` · Denda: Rp ${attendance.latePenalty.toLocaleString("id-ID")}` : "";
        const rangeInfo = attendance.isOutOfRange ? " · ⛔ Out of range" : "";
        lines = [lateInfo, `🕐 ${timeStr} · Shift ${shiftLabel}${penaltyInfo}${rangeInfo}`];
      } else if (attendance.isOutOfRange) {
        lines = [`⚠️ ${name} clocked in`, `🕐 ${timeStr} · Shift ${shiftLabel} · ⛔ Out of range`];
      } else {
        lines = [`✅ ${name} clocked in`, `🕐 ${timeStr} · Shift ${shiftLabel}`];
      }

      sendWhatsappMessage(lines.join("\n"), process.env.OPENCLAW_WA_BARISTA).catch(() => {});
      if (photoUrl) {
        console.log(`[Attendance] Sending photo, photoUrl length: ${photoUrl.length}, starts with: ${photoUrl.slice(0, 50)}`);
        sendWhatsappMedia("📸 Selfie clock-in", photoUrl, "barista").catch((err) => {
          console.error("[Attendance] Photo send failed:", err);
        });
      }
    }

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
        shiftTemplate: true,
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
