export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
    try {
        const [
            products,
            suppliers,
            employees,
            inventory,
            expenses,
            categories,
            modifiers,
            promos,
            coa,
            purchaseOrders,
            cashAdvances,
        ] = await Promise.all([
            prisma.product.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.supplier.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.employee.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.inventoryItem.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.expense.findMany({ where: { deletedAt: { not: null } }, select: { id: true, description: true, deletedAt: true } }),
            prisma.category.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.modifier.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.promo.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
            prisma.chartOfAccount.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, code: true, deletedAt: true } }),
            prisma.purchaseOrder.findMany({ where: { deletedAt: { not: null } }, include: { supplier: true } }),
            prisma.cashAdvance.findMany({ where: { deletedAt: { not: null } }, include: { employee: true } }),
        ]);

        return NextResponse.json({
            product: products.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "product" })),
            supplier: suppliers.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "supplier" })),
            employee: employees.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "employee" })),
            inventory: inventory.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "inventory" })),
            expense: expenses.map(r => ({ id: r.id, label: r.description, deletedAt: r.deletedAt, type: "expense" })),
            category: categories.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "category" })),
            modifier: modifiers.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "modifier" })),
            promo: promos.map(r => ({ id: r.id, label: r.name, deletedAt: r.deletedAt, type: "promo" })),
            coa: coa.map(r => ({ id: r.id, label: `${r.code} - ${r.name}`, deletedAt: r.deletedAt, type: "coa" })),
            "purchase-order": purchaseOrders.map(r => ({ id: r.id, label: `PO-${r.id.substring(0, 6)} (${(r as any).supplier?.name ?? "-"})`, deletedAt: r.deletedAt, type: "purchase-order" })),
            "cash-advance": cashAdvances.map(r => ({ id: r.id, label: `Kasbon ${(r as any).employee?.name ?? "-"} Rp${r.amount.toLocaleString("id-ID")}`, deletedAt: r.deletedAt, type: "cash-advance" })),
        });
    } catch (error: any) {
        console.error("Trash GET error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
