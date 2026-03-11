import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const expenses = await prisma.expense.findMany({
            orderBy: { date: 'desc' }
        });
        return NextResponse.json(expenses);
    } catch (error) {
        console.error("Failed to fetch expenses:", error);
        return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const data = await request.json();

        // Validation
        if (!data.ledgerGroup || !data.accountName || !data.amount) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        const expense = await prisma.expense.create({
            data: {
                date: data.date ? new Date(data.date) : new Date(),
                ledgerGroup: data.ledgerGroup, // "OPERATIONAL", "MARKETING", "HR", "ASSET"
                accountName: data.accountName,
                amount: parseFloat(data.amount),
                description: data.description || "",
            }
        });

        return NextResponse.json(expense, { status: 201 });
    } catch (error) {
        console.error("Failed to create expense:", error);
        return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
    }
}
