import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const payrolls = await prisma.payroll.findMany({
            include: { employee: true },
            orderBy: { date: 'desc' }
        });
        return NextResponse.json(payrolls);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { employeeId, periodStart, periodEnd, customKasbonDeduction } = body;

        if (!employeeId || !periodStart || !periodEnd) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const employee = await prisma.employee.findUnique({
            where: { id: employeeId }
        });

        if (!employee) {
            return NextResponse.json({ error: "Employee not found" }, { status: 404 });
        }

        const startDate = new Date(periodStart);
        const endDate = new Date(periodEnd);
        endDate.setHours(23, 59, 59, 999);

        // 1. Calculate Late Deductions (Rp 50,000 per late CLOCK_IN)
        const LATE_FINE_PER_DAY = 50000;
        const lateAttendances = await prisma.attendance.count({
            where: {
                employeeId,
                type: "CLOCK_IN",
                isLate: true,
                timestamp: { gte: startDate, lte: endDate }
            }
        });
        const totalLateDeduction = lateAttendances * LATE_FINE_PER_DAY;

        // 2. Calculate base salary based on wageType
        const wageType = (employee as any).wageType || "PER_MONTH";
        const tunjangan = (employee as any).tunjangan || 0;
        let baseSalary = employee.baseSalary || 0;

        if (wageType === "PER_SHIFT") {
            // Count total CLOCK_IN attendances in period (each = one shift worked)
            const shiftCount = await prisma.attendance.count({
                where: {
                    employeeId,
                    type: "CLOCK_IN",
                    timestamp: { gte: startDate, lte: endDate }
                }
            });
            const shiftRate = (employee as any).shiftRate || 0;
            baseSalary = shiftCount * shiftRate;
        }

        const totalEarnings = baseSalary + tunjangan;

        // 3. Calculate Kasbon Deductions — support custom amount override
        const unpaidKasbons = await prisma.cashAdvance.findMany({
            where: { employeeId, status: "UNPAID", date: { lte: endDate } },
            orderBy: { date: "asc" } // oldest first
        });

        const autoKasbonTotal = unpaidKasbons.reduce((sum, k) => sum + k.amount, 0);
        const totalCashAdvanceDeduction = customKasbonDeduction !== undefined && customKasbonDeduction !== null
            ? Math.min(Number(customKasbonDeduction), autoKasbonTotal)
            : autoKasbonTotal;

        // Determine which kasbons to mark PAID (oldest first, up to the deduction amount)
        const kasbonsToPay: string[] = [];
        let runningTotal = 0;
        for (const k of unpaidKasbons) {
            if (runningTotal + k.amount <= totalCashAdvanceDeduction + 0.01) {
                kasbonsToPay.push(k.id);
                runningTotal += k.amount;
            } else {
                break; // Leave remaining kasbons UNPAID for future payrolls
            }
        }

        // 4. Compute Net Salary
        const rawNetSalary = totalEarnings - totalLateDeduction - totalCashAdvanceDeduction;

        // 5. Create Payroll and Mark settled Kasbons as PAID via Transaction
        const payroll = await prisma.$transaction(async (tx) => {
            if (kasbonsToPay.length > 0) {
                await tx.cashAdvance.updateMany({
                    where: { id: { in: kasbonsToPay } },
                    data: { status: "PAID" }
                });
            }

            return await tx.payroll.create({
                data: {
                    employeeId,
                    periodStart: startDate,
                    periodEnd: endDate,
                    baseSalary: totalEarnings, // includes tunjangan
                    totalLateDeduction,
                    totalCashAdvanceDeduction,
                    netSalary: rawNetSalary
                },
                include: { employee: true }
            });
        });

        return NextResponse.json(payroll);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
