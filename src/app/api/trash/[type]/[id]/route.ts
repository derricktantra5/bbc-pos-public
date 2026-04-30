import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: { type: string; id: string } };

// POST /api/trash/[type]/[id] — restore (set deletedAt = null)
export async function POST(_req: Request, { params }: Params) {
    const { type, id } = params;
    try {
        await restore(type, id);
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

// DELETE /api/trash/[type]/[id] — permanent hard delete
export async function DELETE(_req: Request, { params }: Params) {
    const { type, id } = params;
    try {
        await hardDelete(type, id);
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

async function restore(type: string, id: string) {
    switch (type) {
        case "product": return prisma.product.update({ where: { id }, data: { deletedAt: null } });
        case "supplier": return prisma.supplier.update({ where: { id }, data: { deletedAt: null } });
        case "employee": return prisma.employee.update({ where: { id }, data: { deletedAt: null } });
        case "inventory": return prisma.inventoryItem.update({ where: { id }, data: { deletedAt: null } });
        case "expense": return prisma.expense.update({ where: { id }, data: { deletedAt: null } });
        case "category": return prisma.category.update({ where: { id }, data: { deletedAt: null } });
        case "modifier": return prisma.modifier.update({ where: { id }, data: { deletedAt: null } });
        case "promo": return prisma.promo.update({ where: { id }, data: { deletedAt: null } });
        case "coa": return prisma.chartOfAccount.update({ where: { id }, data: { deletedAt: null } });
        case "purchase-order": return prisma.purchaseOrder.update({ where: { id }, data: { deletedAt: null } });
        case "cash-advance": return prisma.cashAdvance.update({ where: { id }, data: { deletedAt: null } });
        default: throw new Error(`Unknown type: ${type}`);
    }
}

async function hardDelete(type: string, id: string) {
    switch (type) {
        case "product": return prisma.product.delete({ where: { id } });
        case "supplier": return prisma.supplier.delete({ where: { id } });
        case "employee": return prisma.employee.delete({ where: { id } });
        case "inventory": return prisma.inventoryItem.delete({ where: { id } });
        case "expense": return prisma.expense.delete({ where: { id } });
        case "category": return prisma.category.delete({ where: { id } });
        case "modifier": return prisma.modifier.delete({ where: { id } });
        case "promo": return prisma.promo.delete({ where: { id } });
        case "coa": return prisma.chartOfAccount.delete({ where: { id } });
        case "purchase-order":
            // Delete items first due to FK constraints
            await prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });
            return prisma.purchaseOrder.delete({ where: { id } });
        case "cash-advance": return prisma.cashAdvance.delete({ where: { id } });
        default: throw new Error(`Unknown type: ${type}`);
    }
}
