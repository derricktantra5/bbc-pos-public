import { PrismaClient } from "@prisma/client";

export type AttendanceDetail = {
    date: string;
    shiftName: string;
    multiplier: number;
    latePenalty: number;
    lateMinutes: number;
};

export type PayrollPreview = {
    employeeId: string;
    employeeName: string;
    position: string;
    wageType: string;
    shiftRate: number;
    shiftsWorked: number;
    shiftEarnings: number;
    mealAllowance: number;
    transportAllowance: number;
    revenueBonusAmount: number;
    punctualityBonusAmount: number;
    tunjangan: number;
    totalEarnings: number;
    totalLateDeduction: number;
    lateCount: number;
    unpaidKasbonBalance: number;
    totalCashAdvanceDeduction: number;
    netSalary: number;
    attendanceDetails: AttendanceDetail[];
    kasbonIds: string[];
};

/**
 * Calculate payroll for a single employee (read-only, no DB writes).
 * Used by both preview and bulk-pay endpoints.
 */
export async function calculatePayroll(
    prisma: PrismaClient | any,
    employeeId: string,
    periodStart: Date,
    periodEnd: Date,
    customKasbonDeduction?: number | null
): Promise<PayrollPreview> {
    const employee = await prisma.employee.findUnique({
        where: { id: employeeId },
        include: { allowance: true },
    });

    if (!employee) throw new Error(`Employee ${employeeId} not found`);

    const allowance = (employee as any).allowance || {
        mealPerShift: 25000,
        mealLongShiftX2: true,
        transportMonthly: 0,
        revenueBonus: false,
        revenueBonusRate: 0,
        punctualityBonus: 0,
    };

    // Fetch CLOCK_IN + SICK + LEAVE attendances
    const attendances = await prisma.attendance.findMany({
        where: {
            employeeId,
            type: { in: ["CLOCK_IN", "SICK", "LEAVE"] },
            timestamp: { gte: periodStart, lte: periodEnd },
        },
        include: { shiftTemplate: true },
        orderBy: { timestamp: "asc" },
    });

    const wageType = (employee as any).wageType || "PER_MONTH";
    const shiftRate = (employee as any).shiftRate || 0;
    let baseSalary = employee.baseSalary || 0;
    let shiftEarnings = 0;
    let mealAllowance = 0;
    const attendanceDetails: AttendanceDetail[] = [];

    for (const att of attendances) {
        const attType = att.type;
        const isSickLeave = attType === "SICK" || attType === "LEAVE";

        if (isSickLeave) {
            // Sick/Leave: 1x shift rate, no meal, no late penalty
            if (wageType === "PER_SHIFT") {
                shiftEarnings += shiftRate;
            }
            attendanceDetails.push({
                date: att.timestamp.toISOString(),
                shiftName: attType === "SICK" ? "Sakit" : "Cuti",
                multiplier: 1,
                latePenalty: 0,
                lateMinutes: 0,
            });
            continue;
        }

        // Normal CLOCK_IN
        const tmpl = (att as any).shiftTemplate;
        const baseMultiplier = tmpl?.wageMultiplier ?? (tmpl?.isLongShift ? 2 : 1);
        const mealMultiplier = (tmpl?.isLongShift && allowance.mealLongShiftX2) ? 2 : 1;

        const hoursWorked = (att as any).hoursWorked;
        const hoursFraction = hoursWorked != null ? hoursWorked / 8 : 1;
        const multiplier = baseMultiplier * hoursFraction;

        if (wageType === "PER_SHIFT") {
            shiftEarnings += shiftRate * multiplier;
        }
        mealAllowance += allowance.mealPerShift * mealMultiplier * hoursFraction;

        attendanceDetails.push({
            date: att.timestamp.toISOString(),
            shiftName: (att as any).shiftType || tmpl?.name || "—",
            multiplier,
            latePenalty: (att as any).latePenalty || 0,
            lateMinutes: (att as any).lateMinutes || 0,
        });
    }

    if (wageType === "PER_MONTH") {
        shiftEarnings = baseSalary;
    }

    // Transport
    const transportAllowance = allowance.transportMonthly || 0;

    // Revenue bonus
    let revenueBonusAmount = 0;
    if (allowance.revenueBonus && allowance.revenueBonusRate > 0) {
        const cafeLocation = await prisma.location.findFirst({ where: { type: "CAFE" } });
        if (cafeLocation) {
            const grossSales = await prisma.transaction.aggregate({
                where: {
                    locationId: cafeLocation.id,
                    date: { gte: periodStart, lte: periodEnd },
                    status: "COMPLETED",
                },
                _sum: { totalGross: true },
            });
            revenueBonusAmount = (grossSales._sum.totalGross || 0) * allowance.revenueBonusRate;
        }
    }

    // Late deductions
    const totalLateDeduction = attendances.reduce(
        (sum: number, att: any) => sum + (att.latePenalty || 0), 0
    );
    const lateCount = attendances.filter((att: any) => (att.latePenalty || 0) > 0).length;

    // Punctuality bonus
    const punctualityBonusAmount = totalLateDeduction === 0 ? (allowance.punctualityBonus || 0) : 0;

    // Tunjangan
    const tunjangan = (employee as any).tunjangan || 0;

    // Kasbon
    const unpaidKasbons = await prisma.cashAdvance.findMany({
        where: { employeeId, status: "UNPAID", date: { lte: periodEnd } },
        orderBy: { date: "asc" },
    });
    const unpaidKasbonBalance = unpaidKasbons.reduce((sum: number, k: any) => sum + k.amount, 0);

    const totalCashAdvanceDeduction = customKasbonDeduction !== undefined && customKasbonDeduction !== null
        ? Math.min(Number(customKasbonDeduction), unpaidKasbonBalance)
        : unpaidKasbonBalance;

    // Determine which kasbons would be paid
    const kasbonIds: string[] = [];
    let runningTotal = 0;
    for (const k of unpaidKasbons) {
        if (runningTotal + k.amount <= totalCashAdvanceDeduction + 0.01) {
            kasbonIds.push(k.id);
            runningTotal += k.amount;
        } else break;
    }

    // Net
    const totalEarnings = shiftEarnings + mealAllowance + transportAllowance + revenueBonusAmount + punctualityBonusAmount + tunjangan;
    const netSalary = totalEarnings - totalLateDeduction - totalCashAdvanceDeduction;

    return {
        employeeId,
        employeeName: employee.name,
        position: (employee as any).position || "FULLTIME",
        wageType,
        shiftRate,
        shiftsWorked: attendances.length,
        shiftEarnings,
        mealAllowance,
        transportAllowance,
        revenueBonusAmount,
        punctualityBonusAmount,
        tunjangan,
        totalEarnings,
        totalLateDeduction,
        lateCount,
        unpaidKasbonBalance,
        totalCashAdvanceDeduction,
        netSalary,
        attendanceDetails,
        kasbonIds,
    };
}
