import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const DAY_MAP: Record<string, string> = {
    "0": "SUN",
    "1": "MON",
    "2": "TUE",
    "3": "WED",
    "4": "THU",
    "5": "FRI",
    "6": "SAT",
};

const WEEKEND_DAYS = new Set([0, 5, 6]); // Fri, Sat, Sun

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { weekStartDate } = body;

        if (!weekStartDate) {
            return NextResponse.json({ error: "weekStartDate is required (YYYY-MM-DD)" }, { status: 400 });
        }

        const weekStart = new Date(weekStartDate);
        weekStart.setHours(0, 0, 0, 0);

        // Build the 7 days of the week
        const weekDays: Date[] = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(weekStart);
            d.setDate(weekStart.getDate() + i);
            weekDays.push(d);
        }

        // Get all active employees with their defaultDays
        const employees = await prisma.employee.findMany({
            where: { deletedAt: null, defaultDays: { not: null } },
            orderBy: { createdAt: "asc" },
        });

        // Get all active shift templates
        const shiftTemplates = await prisma.shiftTemplate.findMany({
            where: { isActive: true },
        });

        // Check existing scheduled shifts for this week to skip duplicates
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);

        const existing = await prisma.scheduledShift.findMany({
            where: {
                scheduledDate: { gte: weekStart, lte: weekEnd },
            },
            select: { employeeId: true, scheduledDate: true },
        });

        // Build a Set of "employeeId|YYYY-MM-DD" for fast lookup
        const existingSet = new Set(
            existing.map((s) => {
                const d = new Date(s.scheduledDate);
                return `${s.employeeId}|${d.toISOString().slice(0, 10)}`;
            })
        );

        const created: unknown[] = [];
        const skipped: string[] = [];

        // Alternating logic:
        // Split eligible employees into two groups (pagi/sore) by index.
        // Each employee stays in their group for the whole week.
        // Group 0 (even index) = Pagi, Group 1 (odd index) = Sore
        // This ensures roughly half the team is on each shift per day.

        for (let empIdx = 0; empIdx < employees.length; empIdx++) {
            const employee = employees[empIdx];
            const defaultDays: string[] = JSON.parse(employee.defaultDays || "[]");
            const position = employee.position || "FULLTIME";

            // Determine shift rotation group: 0 = pagi, 1 = sore
            const shiftGroup = empIdx % 2; // 0 = pagi, 1 = sore

            for (const day of weekDays) {
                const dayOfWeek = DAY_MAP[day.getDay().toString()];
                if (!defaultDays.includes(dayOfWeek)) continue;

                const dateStr = day.toISOString().slice(0, 10);
                const key = `${employee.id}|${dateStr}`;

                if (existingSet.has(key)) {
                    skipped.push(key);
                    continue;
                }

                const isWeekend = WEEKEND_DAYS.has(day.getDay());
                const dayTypePref = isWeekend ? "WEEKEND" : "WEEKDAY";

                let template = null;

                if (position === "FULLTIME" || position === "HEADBAR") {
                    // Get all matching templates for this position + day type
                    const candidates = shiftTemplates.filter(
                        (t) =>
                            (t.positionType === "FULLTIME" || t.positionType === "ALL") &&
                            t.dayType === dayTypePref
                    );
                    // Candidates are typically [Pagi Weekday, Sore Weekday] or [Pagi Weekend, Sore Weekend]
                    // shiftGroup 0 = first (Pagi), shiftGroup 1 = last (Sore)
                    if (candidates.length > 0) {
                        template = candidates[shiftGroup % candidates.length];
                    }
                } else {
                    // PARTTIME: rotate among ALL day type templates (Pagi PT, Middle, Sore PT, Malam)
                    const candidates = shiftTemplates.filter(
                        (t) =>
                            (t.positionType === "PARTTIME" || t.positionType === "ALL") &&
                            t.dayType === "ALL"
                    );
                    // Rotate: group 0 = pagi/middle, group 1 = sore/malam
                    if (candidates.length > 0) {
                        template = candidates[shiftGroup % candidates.length];
                    }
                }

                if (!template) continue;

                const newShift = await prisma.scheduledShift.create({
                    data: {
                        employeeId: employee.id,
                        shiftTemplateId: template.id,
                        scheduledDate: day,
                        status: "SCHEDULED",
                    },
                    include: {
                        employee: { select: { id: true, name: true } },
                        shiftTemplate: { select: { id: true, name: true } },
                    },
                });

                created.push(newShift);
                existingSet.add(key);
            }
        }

        return NextResponse.json({
            created: created.length,
            skipped: skipped.length,
            shifts: created,
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : "Unknown error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
