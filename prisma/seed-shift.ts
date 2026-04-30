import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Seeding shift/tunjangan data...");

    // 1. Seed ShiftTemplates
    const shiftTemplates = [
        { name: "Pagi Weekday",  positionType: "FULLTIME", dayType: "WEEKDAY",  startTime: "08:30", endTime: "16:45", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore Weekday",  positionType: "FULLTIME", dayType: "WEEKDAY",  startTime: "16:30", endTime: "00:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Pagi Weekend",  positionType: "FULLTIME", dayType: "WEEKEND",  startTime: "06:30", endTime: "14:45", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore Weekend",  positionType: "FULLTIME", dayType: "WEEKEND",  startTime: "14:30", endTime: "22:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Pagi (PT)",     positionType: "PARTTIME", dayType: "ALL",      startTime: "09:30", endTime: "17:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Middle",        positionType: "PARTTIME", dayType: "ALL",      startTime: "10:30", endTime: "18:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore (PT)",     positionType: "PARTTIME", dayType: "ALL",      startTime: "16:30", endTime: "00:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Malam",         positionType: "PARTTIME", dayType: "ALL",      startTime: "17:00", endTime: "01:00", isLongShift: false, lateToleranceMinutes: 0 },
    ];

    for (const st of shiftTemplates) {
        const existing = await (prisma as any).shiftTemplate.findFirst({ where: { name: st.name } });
        if (!existing) {
            await (prisma as any).shiftTemplate.create({ data: st });
            console.log(`Created ShiftTemplate: ${st.name}`);
        } else {
            console.log(`ShiftTemplate already exists: ${st.name}`);
        }
    }

    // 2. Seed LatePenaltyRules
    const latePenaltyRules = [
        { minMinutes: 1,  maxMinutes: 10,  penaltyAmount: 10000 },
        { minMinutes: 11, maxMinutes: 30,  penaltyAmount: 30000 },
        { minMinutes: 31, maxMinutes: null, penaltyAmount: 50000 },
    ];

    for (const rule of latePenaltyRules) {
        const existing = await (prisma as any).latePenaltyRule.findFirst({ where: { minMinutes: rule.minMinutes } });
        if (!existing) {
            await (prisma as any).latePenaltyRule.create({ data: rule });
            console.log(`Created LatePenaltyRule: ${rule.minMinutes}-${rule.maxMinutes ?? "∞"} min → Rp ${rule.penaltyAmount}`);
        }
    }

    // 3. Update employee positions + defaultDays + create allowances
    // Known employees: Employee 1=HEADBAR, Employee 2/3/4=FULLTIME, Employee 5/6/7=PARTTIME
    const positionMap: Record<string, string> = {
        "employee1": "HEADBAR",
        "employee2": "FULLTIME",
        "employee3": "FULLTIME",
        "employee4": "FULLTIME",
        "employee5": "PARTTIME",
        "employee6": "PARTTIME",
        "employee7": "PARTTIME",
    };

    const DAYS_ALL = JSON.stringify(["MON","TUE","WED","THU","FRI","SAT","SUN"]);
    const DAYS_EMP5 = JSON.stringify(["MON","TUE","WED","THU"]);
    const DAYS_EMP7 = JSON.stringify(["FRI","SAT","SUN"]);

    const defaultDaysMap: Record<string, string> = {
        "employee1": DAYS_ALL,
        "employee2": DAYS_ALL,
        "employee3": DAYS_ALL,
        "employee4": DAYS_ALL,
        "employee5": DAYS_EMP5,
        "employee7": DAYS_EMP7,
        "employee6": DAYS_ALL,
    };

    const allowanceByPosition: Record<string, {
        mealPerShift: number;
        mealLongShiftX2: boolean;
        transportMonthly: number;
        revenueBonus: boolean;
        revenueBonusRate: number;
        punctualityBonus: number;
    }> = {
        HEADBAR: { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 500000, revenueBonus: true, revenueBonusRate: 0.30,  punctualityBonus: 250000 },
        FULLTIME: { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 500000, revenueBonus: true, revenueBonusRate: 0.233, punctualityBonus: 250000 },
        PARTTIME: { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 0,      revenueBonus: false, revenueBonusRate: 0,   punctualityBonus: 150000 },
    };

    const employees = await prisma.employee.findMany({ where: { deletedAt: null } });

    for (const emp of employees) {
        const key = emp.name.toLowerCase();
        const position = positionMap[key];
        const defaultDays = defaultDaysMap[key];

        if (position) {
            await prisma.employee.update({
                where: { id: emp.id },
                data: { position, defaultDays: defaultDays || null },
            });
            console.log(`Updated employee ${emp.name}: position=${position}`);

            // Create allowance
            const allowanceData = allowanceByPosition[position];
            const existingAllowance = await (prisma as any).employeeAllowance.findUnique({ where: { employeeId: emp.id } });
            if (!existingAllowance) {
                await (prisma as any).employeeAllowance.create({ data: { employeeId: emp.id, ...allowanceData } });
                console.log(`Created allowance for ${emp.name}`);
            } else {
                console.log(`Allowance already exists for ${emp.name}`);
            }
        }
    }

    console.log("Shift/tunjangan seeding complete!");
}

main()
    .then(() => prisma.$disconnect())
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
