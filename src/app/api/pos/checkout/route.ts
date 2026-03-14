import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { items, paymentMethod, memberId, totalGross, locationId, discountAmount } = body;

        if (!items || items.length === 0 || !paymentMethod || totalGross === undefined || !locationId) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // 1. Validate the provided location
        const cafeLocation = await prisma.location.findUnique({
            where: { id: locationId },
        });

        if (!cafeLocation || cafeLocation.type !== "CAFE") {
            return NextResponse.json({ error: "Invalid or missing Cafe location for stock deduction." }, { status: 400 });
        }

        // 2. Wrap all operations in a Prisma Transaction to ensure atomic data integrity
        const transactionResult = await prisma.$transaction(async (tx) => {
            let totalCogs = 0;
            let totalCups = 0;
            const transactionItemsData: any[] = [];

            // Pre-fetch all recipes for the products being bought to calculate COGS and Stock Deduction
            for (const item of items) {
                const product = await tx.product.findUnique({
                    where: { id: item.productId },
                    include: { category: true,
                        recipes: {
                            include: { inventoryItem: true
                            }
                        }
                    }
                });

                if (!product) throw new Error(`Product ${item.productId} not found`);

                // Since totalGross is manually input for Ojol, we just record the basePrice for items 
                // Alternatively, we could proportionately distribute the markup, but basePrice is safer.
                const priceAtSale = product.basePrice;

                transactionItemsData.push({
                    productId: product.id,
                    quantity: item.quantity,
                    priceAtSale,
                    modifiers: item.modifiers || null
                });

                // If this is a Coffee or Non-Coffee drink, it counts towards the cups
                if (product.category?.name === "Coffee" || product.category?.name === "Non-Coffee") {
                    totalCups += item.quantity;
                }

                // Calculate COGS and Queue Stock Deductions based on BOM (Bill of Materials)
                for (const recipeLine of product.recipes) {
                    const requiredQtyPerCup = recipeLine.quantityNeeded;
                    const totalRequiredQty = requiredQtyPerCup * item.quantity;
                    const avgCost = recipeLine.inventoryItem.averageCost || 0;

                    // Add to COGS
                    totalCogs += totalRequiredQty * avgCost;

                    // Deduct physical stock from the CAFE location
                    // Note: We use updateMany as a safe way in case the specific stock row doesn't perfectly exist yet, 
                    // though ideally all items should be seeded to all locations.
                    await tx.stock.updateMany({
                        where: {
                            locationId: cafeLocation.id,
                            inventoryItemId: recipeLine.inventoryItemId,
                        },
                        data: {
                            quantity: {
                                decrement: totalRequiredQty,
                            },
                        },
                    });
                }
            }

            // 3. Create the Transaction Record WITH Items
            const createdTransaction = await tx.transaction.create({
                data: {
                    totalGross: Number(totalGross),
                    paymentMethod,
                    cogsTotal: totalCogs,
                    discountAmount: discountAmount ? Number(discountAmount) : 0,
                    memberId: memberId || null,
                    items: {
                        create: transactionItemsData
                    }
                },
            });

            // 4. Update Member Cup Count (Smart Loyalty)
            if (memberId && totalCups > 0) {
                await tx.member.update({
                    where: { id: memberId },
                    data: {
                        cupCount: {
                            increment: totalCups,
                        },
                    },
                });
            }

            return createdTransaction;
        });

        return NextResponse.json(transactionResult, { status: 201 });
    } catch (error: any) {
        console.error("Checkout Transaction Error:", error);
        return NextResponse.json({ error: error.message || "Checkout failed due to an internal error." }, { status: 500 });
    }
}
