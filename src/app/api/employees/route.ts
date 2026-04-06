export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const employees = await prisma.employee.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
            include: {
                cashAdvances: {
                    where: { status: "UNPAID" }
                },
                allowance: true,
            }
        });

        const employeesWithBalance = employees.map((emp: any) => {
            const kasbonBal = emp.cashAdvances.reduce((sum: number, ca: any) => sum + ca.amount, 0);
            return {
                ...emp,
                kasbonBal
            };
        });

        return NextResponse.json(employeesWithBalance);
    } catch (error) {
        console.error("Error fetching employees:", error);
        return NextResponse.json({ error: "Failed to fetch employees" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, baseSalary, role, pin, position, wageType, shiftRate, tunjangan, defaultDays } = body;

        if (!name || baseSalary === undefined) {
            return NextResponse.json({ error: "Name and baseSalary are required" }, { status: 400 });
        }

        const empPosition = position || "FULLTIME";

        const employee = await prisma.employee.create({
            data: {
                name,
                baseSalary: Number(baseSalary),
                role: role || "BARISTA",
                pin: pin || "1234",
                position: empPosition,
                wageType: wageType || "PER_MONTH",
                shiftRate: Number(shiftRate) || 0,
                tunjangan: Number(tunjangan) || 0,
                defaultDays: defaultDays || null,
            },
        });

        // Auto-create EmployeeAllowance based on position
        const allowanceDefaults: Record<string, {
            mealPerShift: number;
            transportMonthly: number;
            revenueBonus: boolean;
            revenueBonusRate: number;
            punctualityBonus: number;
        }> = {
            HEADBAR:  { mealPerShift: 25000, transportMonthly: 500000, revenueBonus: true,  revenueBonusRate: 0.30,  punctualityBonus: 250000 },
            FULLTIME: { mealPerShift: 25000, transportMonthly: 500000, revenueBonus: true,  revenueBonusRate: 0.233, punctualityBonus: 250000 },
            PARTTIME: { mealPerShift: 25000, transportMonthly: 0,      revenueBonus: false, revenueBonusRate: 0,     punctualityBonus: 150000 },
        };

        const defaults = allowanceDefaults[empPosition] || allowanceDefaults["FULLTIME"];
        await prisma.employeeAllowance.create({
            data: { employeeId: employee.id, ...defaults },
        });

        return NextResponse.json(employee, { status: 201 });
    } catch (error) {
        console.error("Error creating employee:", error);
        return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
    }
}
