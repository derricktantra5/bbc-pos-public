import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        const body = await request.json();
        const { name, baseSalary, role, pin, wageType, shiftRate, tunjangan, position } = body;

        if (!name || baseSalary === undefined) {
            return NextResponse.json({ error: "Name and baseSalary are required" }, { status: 400 });
        }

        const employee = await prisma.employee.update({
            where: { id },
            data: {
                name,
                baseSalary: Number(baseSalary),
                role: role || undefined,
                pin: pin || undefined,
                wageType: wageType || "PER_MONTH",
                shiftRate: shiftRate !== undefined ? Number(shiftRate) : 0,
                tunjangan: tunjangan !== undefined ? Number(tunjangan) : 0,
                position: position || undefined,
            },
        });
        return NextResponse.json(employee);
    } catch (error) {
        console.error("Error updating employee:", error);
        return NextResponse.json({ error: "Failed to update employee" }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: { id: string } }
) {
    try {
        const { id } = params;
        await prisma.employee.update({ where: { id }, data: { deletedAt: new Date() } });
        return NextResponse.json({ message: "Deleted successfully" });
    } catch (error) {
        console.error("Error deleting employee:", error);
        return NextResponse.json({ error: "Failed to delete employee" }, { status: 500 });
    }
}
