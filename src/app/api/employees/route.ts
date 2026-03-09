import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const employees = await prisma.employee.findMany({
            orderBy: { name: "asc" },
        });
        return NextResponse.json(employees);
    } catch (error) {
        console.error("Error fetching employees:", error);
        return NextResponse.json({ error: "Failed to fetch employees" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, baseSalary } = body;

        if (!name || baseSalary === undefined) {
            return NextResponse.json({ error: "Name and baseSalary are required" }, { status: 400 });
        }

        const employee = await prisma.employee.create({
            data: { 
                name, 
                baseSalary: Number(baseSalary) 
            },
        });
        return NextResponse.json(employee, { status: 201 });
    } catch (error) {
        console.error("Error creating employee:", error);
        return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
    }
}
