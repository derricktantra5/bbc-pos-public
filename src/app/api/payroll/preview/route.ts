import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculatePayroll } from "@/lib/payrollCalc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const periodStart = searchParams.get("periodStart");
        const periodEnd = searchParams.get("periodEnd");

        if (!periodStart || !periodEnd) {
            return NextResponse.json({ error: "periodStart and periodEnd required (YYYY-MM-DD)" }, { status: 400 });
        }

        const startDate = new Date(periodStart);
        const endDate = new Date(periodEnd);
        endDate.setHours(23, 59, 59, 999);

        // Get all active employees
        const employees = await prisma.employee.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
        });

        // Calculate preview for each
        const previews = [];
        for (const emp of employees) {
            try {
                const preview = await calculatePayroll(prisma, emp.id, startDate, endDate);
                previews.push(preview);
            } catch (e) {
                // Skip employees that fail calculation
                console.error(`Payroll preview failed for ${emp.name}:`, e);
            }
        }

        return NextResponse.json(previews);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
