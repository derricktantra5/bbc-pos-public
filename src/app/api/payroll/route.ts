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
        const { employeeId, periodStart, periodEnd } = body;
        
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

        // 1. Calculate Late Deductions
        // Assuming fine is Rp 50,000 per late arrival. Should make this dynamic later but hardcode for now.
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

        // 2. Calculate Kasbon Deductions (UNPAID up to endDate)
        const unpaidKasbons = await prisma.cashAdvance.findMany({
            where: {
                employeeId,
                status: "UNPAID",
                date: { lte: endDate }
            }
        });

        const totalCashAdvanceDeduction = unpaidKasbons.reduce((sum, k) => sum + k.amount, 0);

        // 3. Compute Net Salary
        const baseSalary = employee.baseSalary || 0;
        const rawNetSalary = baseSalary - totalLateDeduction - totalCashAdvanceDeduction;
        const netSalary = Math.max(0, rawNetSalary); // Can't go below 0 usually, but maybe keep negative? Let's cap at 0 for safety but allow negative if debt is huge. Let's not cap if they owe us.

        // 4. Create Payroll and Mark Kasbon as PAID via Transaction
        const payroll = await prisma.$transaction(async (tx) => {
            // Mark all matched kasbon as PAID
            if (unpaidKasbons.length > 0) {
                await tx.cashAdvance.updateMany({
                    where: { id: { in: unpaidKasbons.map(k => k.id) } },
                    data: { status: "PAID" }
                });
            }

            // Create payroll record
            return await tx.payroll.create({
                data: {
                    employeeId,
                    periodStart: startDate,
                    periodEnd: endDate,
                    baseSalary,
                    totalLateDeduction,
                    totalCashAdvanceDeduction,
                    netSalary: rawNetSalary // allow negative
                },
                include: { employee: true }
            });
        });

        return NextResponse.json(payroll);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
