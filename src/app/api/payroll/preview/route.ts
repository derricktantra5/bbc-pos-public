import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculatePayroll } from "@/lib/payrollCalc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const periodStart = searchParams.get("periodStart");
        const periodEnd = searchParams.get("periodEnd");
        const customKasbonDeductionsParam = searchParams.get("customKasbonDeductions");

        if (!periodStart || !periodEnd) {
            return NextResponse.json({ error: "periodStart and periodEnd required (YYYY-MM-DD)" }, { status: 400 });
        }

        // Keep dates as midnight UTC — payrollCalc handles the +1 day internally
        const startDate = new Date(periodStart + "T00:00:00.000Z");
        const endDate = new Date(periodEnd + "T00:00:00.000Z");

        let customKasbonDeductions: Record<string, number> | undefined;
        if (customKasbonDeductionsParam) {
            try {
                customKasbonDeductions = JSON.parse(customKasbonDeductionsParam);
            } catch {
                return NextResponse.json({ error: "Invalid customKasbonDeductions JSON" }, { status: 400 });
            }
        }

        // Get all active employees
        const employees = await prisma.employee.findMany({
            where: { deletedAt: null },
            orderBy: { name: "asc" },
        });

        // Calculate preview for each
        const previews = [];
        for (const emp of employees) {
            try {
                const customKasbon = customKasbonDeductions?.[emp.id] ?? undefined;
                const preview = await calculatePayroll(prisma, emp.id, startDate, endDate, customKasbon);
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
