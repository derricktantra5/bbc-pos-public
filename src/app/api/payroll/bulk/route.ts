import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculatePayroll } from "@/lib/payrollCalc";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { periodStart, periodEnd, employeeIds, customKasbonDeductions } = body;

        if (!periodStart || !periodEnd || !employeeIds?.length) {
            return NextResponse.json({ error: "periodStart, periodEnd, and employeeIds[] required" }, { status: 400 });
        }

        const startDate = new Date(periodStart);
        const endDate = new Date(periodEnd);
        endDate.setHours(23, 59, 59, 999);

        const results = await prisma.$transaction(async (tx) => {
            const payrolls = [];

            for (const empId of employeeIds) {
                const customKasbon = customKasbonDeductions?.[empId] ?? undefined;
                const calc = await calculatePayroll(tx, empId, startDate, endDate, customKasbon);

                // Mark kasbons as PAID
                if (calc.kasbonIds.length > 0) {
                    await tx.cashAdvance.updateMany({
                        where: { id: { in: calc.kasbonIds } },
                        data: { status: "PAID" },
                    });
                }

                // Create payroll record
                const payroll = await tx.payroll.create({
                    data: {
                        employeeId: empId,
                        periodStart: startDate,
                        periodEnd: endDate,
                        baseSalary: calc.totalEarnings,
                        totalLateDeduction: calc.totalLateDeduction,
                        totalCashAdvanceDeduction: calc.totalCashAdvanceDeduction,
                        netSalary: calc.netSalary,
                        shiftEarnings: calc.shiftEarnings,
                        mealAllowance: calc.mealAllowance,
                        transportAllowance: calc.transportAllowance,
                        revenueBonusAmount: calc.revenueBonusAmount,
                        punctualityBonusAmount: calc.punctualityBonusAmount,
                    },
                    include: { employee: true },
                });

                payrolls.push(payroll);
            }

            return payrolls;
        });

        return NextResponse.json(results, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
