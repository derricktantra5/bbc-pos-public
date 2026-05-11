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

        // Keep dates as midnight UTC — payrollCalc handles the +1 day internally
        const startDate = new Date(periodStart + "T00:00:00.000Z");
        const endDate = new Date(periodEnd + "T00:00:00.000Z");

        const results = await prisma.$transaction(async (tx) => {
            const payrolls = [];

            for (const empId of employeeIds) {
                const customKasbon = customKasbonDeductions?.[empId] ?? undefined;
                const calc = await calculatePayroll(tx, empId, startDate, endDate, customKasbon);

                // Apply partial payments to kasbons
                if (calc.kasbonPayments.length > 0) {
                    for (const kp of calc.kasbonPayments) {
                        await tx.cashAdvance.update({
                            where: { id: kp.id },
                            data: {
                                paidAmount: { increment: kp.paid },
                                status: kp.remaining <= 0.01 ? "PAID" : "PARTIAL",
                            },
                        });
                    }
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
