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
                }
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
        const { name, baseSalary, role, pin, wageType, shiftRate, tunjangan, position } = body;

        if (!name || baseSalary === undefined) {
            return NextResponse.json({ error: "Name and baseSalary are required" }, { status: 400 });
        }

        const employee = await prisma.employee.create({
            data: {
                name,
                baseSalary: Number(baseSalary),
                role: role || "BARISTA",
                pin: pin || "1234",
                wageType: wageType || "PER_MONTH",
                shiftRate: Number(shiftRate) || 0,
                tunjangan: Number(tunjangan) || 0,
                position: position || "FULLTIME",
            },
        });
        return NextResponse.json(employee, { status: 201 });
    } catch (error) {
        console.error("Error creating employee:", error);
        return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
    }
}
