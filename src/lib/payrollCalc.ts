import { PrismaClient } from "@prisma/client";

export type AttendanceDetail = {
    date: string;
    shiftName: string;
    multiplier: number;
    mealAmount: number;
    latePenalty: number;
    lateMinutes: number;
};

export type KasbonPayment = {
    id: string;
    paid: number;
    remaining: number;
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
    kasbonPayments: KasbonPayment[];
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
            timestamp: { gte: periodStart, lt: new Date(periodEnd.getTime() + 86400000) },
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
                mealAmount: 0,
                latePenalty: 0,
                lateMinutes: 0,
            });
            continue;
        }

        // Normal CLOCK_IN
        const tmpl = (att as any).shiftTemplate;
        const isLongShift = tmpl?.isLongShift || (tmpl?.wageMultiplier ?? 1) > 1;
        const isOvertime = tmpl?.name === 'Overtime';
        // Overtime uses prorated hours (10/8=1.25), Long uses fixed 2x, Normal uses 1x
        const baseMultiplier = isLongShift ? (tmpl?.wageMultiplier ?? 2) : 1;
        const mealMultiplier = (tmpl?.isLongShift && allowance.mealLongShiftX2) ? 2 : 1;

        // === Calculate effective hours worked ===
        // Priority: 1) custom_start/end time → 2) hoursWorked field → 3) shift default
        let effectiveHours: number;
        const customStart = (att as any).customStartTime;
        const customEnd = (att as any).customEndTime;

        if (customStart) {
            const [sh, sm] = customStart.split(':').map(Number);
            let startMinutes = sh * 60 + sm;
            let endMinutes: number;

            if (customEnd) {
                const [eh, em] = customEnd.split(':').map(Number);
                endMinutes = eh * 60 + em;
            } else {
                // No end time → auto based on day of week
                // Weekday (Mon-Thu): 00:30 | Weekend (Fri-Sun): 01:00
                const attDate = new Date(att.timestamp);
                const dow = attDate.getDay(); // 0=Sun, 5=Fri, 6=Sat
                const isWeekend = dow === 0 || dow === 5 || dow === 6;
                const endTime = isWeekend ? '01:00' : '00:30';
                const [eh, em] = endTime.split(':').map(Number);
                endMinutes = eh * 60 + em;
            }

            // Handle overnight shift (end < start = crosses midnight)
            if (endMinutes <= startMinutes) {
                endMinutes += 24 * 60;
            }

            effectiveHours = Math.round((endMinutes - startMinutes) / 60 * 10) / 10;
        } else if ((att as any).hoursWorked != null) {
            effectiveHours = (att as any).hoursWorked;
        } else {
            // Default hours by shift type
            if (isOvertime) {
                effectiveHours = 10;
            } else if (isLongShift) {
                effectiveHours = 16; // 2× normal 8h
            } else {
                effectiveHours = 8;
            }
        }

        // Long shift: fixed 2x rate (ignore hoursFraction for wage)
        // Overtime: uses hoursFraction for extra pay
        let hoursFraction: number;
        let wageMultiplier: number;
        let mealHourFraction: number;

        if (isLongShift) {
            // Fixed 2x wage, fixed 2x meal — no proration
            hoursFraction = 1;
            wageMultiplier = baseMultiplier; // 2
            mealHourFraction = 1;
        } else {
            hoursFraction = effectiveHours / 8;
            wageMultiplier = baseMultiplier; // 1 for normal, 1 for OT
            mealHourFraction = hoursFraction;
        }

        const multiplier = wageMultiplier * hoursFraction;

        if (wageType === "PER_SHIFT") {
            shiftEarnings += shiftRate * multiplier;
        }
        mealAllowance += allowance.mealPerShift * mealMultiplier * mealHourFraction;

        const mealAmount = allowance.mealPerShift * mealMultiplier * mealHourFraction;

        attendanceDetails.push({
            date: att.timestamp.toISOString(),
            shiftName: (att as any).shiftType || tmpl?.name || "—",
            multiplier,
            mealAmount,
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
                    date: { gte: periodStart, lt: new Date(periodEnd.getTime() + 86400000) },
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
        where: { employeeId, status: { in: ["UNPAID", "PARTIAL"] }, date: { lte: periodEnd } },
        orderBy: { date: "asc" },
    });
    const unpaidKasbonBalance = unpaidKasbons.reduce((sum: number, k: any) => sum + (k.totalAmount - k.paidAmount), 0);

    // Determine total deduction
    let totalCashAdvanceDeduction = 0;
    if (customKasbonDeduction !== undefined && customKasbonDeduction !== null) {
        totalCashAdvanceDeduction = Math.min(Number(customKasbonDeduction), unpaidKasbonBalance);
    } else {
        // Default: sum of monthlyDeduction for each kasbon, or full remaining if no monthlyDeduction set
        totalCashAdvanceDeduction = unpaidKasbons.reduce((sum: number, k: any) => {
            const remaining = k.totalAmount - k.paidAmount;
            const deduction = k.monthlyDeduction != null ? Math.min(k.monthlyDeduction, remaining) : remaining;
            return sum + deduction;
        }, 0);
    }

    // Determine which kasbons are paid and how much
    const kasbonIds: string[] = [];
    const kasbonPayments: KasbonPayment[] = [];
    let runningTotal = 0;
    for (const k of unpaidKasbons) {
        const remaining = k.totalAmount - k.paidAmount;
        if (remaining <= 0.01) continue;
        const available = totalCashAdvanceDeduction - runningTotal;
        if (available <= 0.01) break;
        const pay = Math.min(remaining, available);
        kasbonIds.push(k.id);
        kasbonPayments.push({ id: k.id, paid: pay, remaining: remaining - pay });
        runningTotal += pay;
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
        kasbonPayments,
    };
}
