export const dynamic = "force-dynamic";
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
            where: { id: employeeId },
            include: { allowance: true },
        });

        if (!employee) {
            return NextResponse.json({ error: "Employee not found" }, { status: 404 });
        }

        const startDate = new Date(periodStart);
        const endDate = new Date(periodEnd);
        endDate.setHours(23, 59, 59, 999);

        // Get allowance config (use defaults if missing)
        const allowance = (employee as any).allowance || {
            mealPerShift: 25000,
            mealLongShiftX2: true,
            transportMonthly: 0,
            revenueBonus: false,
            revenueBonusRate: 0,
            punctualityBonus: 0,
        };

        // 1. Get all CLOCK_IN attendances in period with shiftTemplate
        const attendances = await prisma.attendance.findMany({
            where: {
                employeeId,
                type: "CLOCK_IN",
                timestamp: { gte: startDate, lte: endDate },
            },
            include: { shiftTemplate: true },
        });

        const wageType = (employee as any).wageType || "PER_MONTH";
        const shiftRate = (employee as any).shiftRate || 0;
        let baseSalary = employee.baseSalary || 0;
        let shiftEarnings = 0;
        let mealAllowance = 0;

        if (wageType === "PER_SHIFT") {
            // 2. shift_earnings: isLongShift ? shiftRate*2 : shiftRate
            for (const att of attendances) {
                const tmpl = (att as any).shiftTemplate;
                const isLongShift = tmpl?.isLongShift || (tmpl?.wageMultiplier ?? 1) > 1;
                const baseMultiplier = isLongShift ? (tmpl?.wageMultiplier ?? 2) : (tmpl?.wageMultiplier ?? 1);
                const hoursWorked = (att as any).hoursWorked;
                const hoursFraction = hoursWorked != null ? hoursWorked / 8 : 1;
                const multiplier = baseMultiplier * hoursFraction;
                shiftEarnings += shiftRate * multiplier;

                const mealMultiplier = (tmpl?.isLongShift && allowance.mealLongShiftX2) ? 2 : 1;
                mealAllowance += allowance.mealPerShift * mealMultiplier * hoursFraction;
            }
            baseSalary = shiftEarnings; // For PER_SHIFT, baseSalary = total shift earnings
        } else {
            // PER_MONTH: baseSalary is fixed, still count meal per shift worked
            for (const att of attendances) {
                const tmpl = (att as any).shiftTemplate;
                const mealMultiplier = (tmpl?.isLongShift && allowance.mealLongShiftX2) ? 2 : 1;
                const hoursWorked = (att as any).hoursWorked;
                const hoursFraction = hoursWorked != null ? hoursWorked / 8 : 1;
                mealAllowance += allowance.mealPerShift * mealMultiplier * hoursFraction;
            }
            shiftEarnings = baseSalary;
        }

        // 4. Transport allowance (monthly fixed)
        const transportAllowance = allowance.transportMonthly || 0;

        // 5. Revenue bonus
        let revenueBonusAmount = 0;
        if (allowance.revenueBonus && allowance.revenueBonusRate > 0) {
            // Find dominant location by most attendances with a scheduledShift
            const attendancesWithShift = await prisma.attendance.findMany({
                where: {
                    employeeId,
                    type: "CLOCK_IN",
                    timestamp: { gte: startDate, lte: endDate },
                    scheduledShiftId: { not: null },
                },
                select: { scheduledShiftId: true },
            });

            // Get transactions for the period to calculate gross sales
            // Use the cafe location (first CAFE type location)
            const cafeLocation = await prisma.location.findFirst({ where: { type: "CAFE" } });
            if (cafeLocation) {
                const grossSales = await prisma.transaction.aggregate({
                    where: {
                        locationId: cafeLocation.id,
                        date: { gte: startDate, lte: endDate },
                        status: "COMPLETED",
                    },
                    _sum: { totalGross: true },
                });
                const totalGross = grossSales._sum.totalGross || 0;
                revenueBonusAmount = totalGross * allowance.revenueBonusRate;
            }
        }

        // 6. Late deductions: sum from attendance records (DB-driven, not hardcoded)
        const totalLateDeduction = attendances.reduce(
            (sum, att) => sum + ((att as any).latePenalty || 0),
            0
        );

        // 7. Punctuality bonus: if no late penalty in period → grant bonus
        const punctualityBonusAmount = totalLateDeduction === 0 ? (allowance.punctualityBonus || 0) : 0;

        // 8. Legacy tunjangan field (kept for compatibility)
        const tunjangan = (employee as any).tunjangan || 0;

        // 9. Calculate kasbon deductions
        const unpaidKasbons = await prisma.cashAdvance.findMany({
            where: { employeeId, status: "UNPAID", date: { lte: endDate } },
            orderBy: { date: "asc" },
        });

        const autoKasbonTotal = unpaidKasbons.reduce((sum, k) => sum + k.amount, 0);
        const totalCashAdvanceDeduction = customKasbonDeduction !== undefined && customKasbonDeduction !== null
            ? Math.min(Number(customKasbonDeduction), autoKasbonTotal)
            : autoKasbonTotal;

        // Mark which kasbons to pay
        const kasbonsToPay: string[] = [];
        let runningTotal = 0;
        for (const k of unpaidKasbons) {
            if (runningTotal + k.amount <= totalCashAdvanceDeduction + 0.01) {
                kasbonsToPay.push(k.id);
                runningTotal += k.amount;
            } else {
                break;
            }
        }

        // 10. Compute net salary
        // netSalary = shiftEarnings + mealAllowance + transportAllowance + revenueBonusAmount + punctualityBonusAmount + tunjangan - totalLateDeduction - totalCashAdvanceDeduction - PPh21
        const totalEarnings = shiftEarnings + mealAllowance + transportAllowance + revenueBonusAmount + punctualityBonusAmount + tunjangan;

        // PPh 21 (employee income tax) — only if enabled in tax settings
        const settings = await prisma.storeSetting.findFirst();
        const pphEnabled = settings?.pphEnabled && (settings?.pphRate || 0) > 0;
        const pphAmount = pphEnabled ? Math.round(totalEarnings * (settings!.pphRate / 100)) : 0;

        const netSalary = totalEarnings - totalLateDeduction - totalCashAdvanceDeduction - pphAmount;

        // 11. Create Payroll + journal entry
        const payroll = await prisma.$transaction(async (tx) => {
            if (kasbonsToPay.length > 0) {
                await tx.cashAdvance.updateMany({
                    where: { id: { in: kasbonsToPay } },
                    data: { status: "PAID" },
                });
            }

            const created = await tx.payroll.create({
                data: {
                    employeeId,
                    periodStart: startDate,
                    periodEnd: endDate,
                    baseSalary: totalEarnings,
                    totalLateDeduction,
                    totalCashAdvanceDeduction,
                    netSalary,
                    shiftEarnings,
                    mealAllowance,
                    transportAllowance,
                    revenueBonusAmount,
                    punctualityBonusAmount,
                    pphDeducted: pphAmount,
                },
                include: { employee: true },
            });

            // Journal Entry: Dr Salary Expense / Cr CASH-01 (net) [+ Cr LI-PPH-21-01 if PPh enabled]
            try {
                let salaryExpenseCoa = await tx.chartOfAccount.findFirst({ where: { code: "OPEX-SALARY-01" } })
                    ?? await tx.chartOfAccount.create({ data: { code: "OPEX-SALARY-01", name: "Salary Expense", ledgerGroup: "HR" } });
                const cashCoa = await tx.chartOfAccount.findFirst({ where: { code: "CASH-01" } });

                if (cashCoa && totalEarnings > 0) {
                    const lines: { coaId: string; debit: number; credit: number }[] = [
                        { coaId: salaryExpenseCoa.id, debit: totalEarnings, credit: 0 },
                    ];
                    if (pphAmount > 0) {
                        let pphCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-PPH-21-01" } })
                            ?? await tx.chartOfAccount.create({ data: { code: "LI-PPH-21-01", name: "PPh 21 Payable", ledgerGroup: "LIABILITY" } });
                        lines.push({ coaId: pphCoa.id, debit: 0, credit: pphAmount });
                    }
                    if (totalCashAdvanceDeduction > 0) {
                        // Kasbon outstanding being settled — credit LI-02
                        const kasbonCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-02" } });
                        if (kasbonCoa) {
                            lines.push({ coaId: kasbonCoa.id, debit: 0, credit: totalCashAdvanceDeduction });
                        }
                    }
                    lines.push({ coaId: cashCoa.id, debit: 0, credit: netSalary });

                    // Total debit must equal total credit. Verify.
                    const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
                    const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
                    // late deduction reduces salary expense → not balanced unless we account for it
                    if (Math.abs(totalDebit - totalCredit) > 0.01 && totalLateDeduction > 0) {
                        // Adjust salary expense down by late deduction (denda); add late penalty income offset
                        // Simpler: reduce salary debit by late deduction, treat as never expensed
                        lines[0].debit -= totalLateDeduction;
                    }

                    const tdebit = lines.reduce((s, l) => s + l.debit, 0);
                    const tcredit = lines.reduce((s, l) => s + l.credit, 0);
                    if (Math.abs(tdebit - tcredit) < 0.01) {
                        await tx.journalEntry.create({
                            data: {
                                date: new Date(),
                                referenceId: `payroll-${created.id}`,
                                description: `Payroll ${created.employee.name} ${startDate.toISOString().slice(0, 10)} → ${endDate.toISOString().slice(0, 10)}`,
                                payrollId: created.id,
                                lines: { create: lines },
                            },
                        });
                    }
                }
            } catch (e) {
                console.error("[Payroll JE]", e);
                // Don't fail payroll create on journal error
            }

            return created;
        });

        return NextResponse.json(payroll);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
