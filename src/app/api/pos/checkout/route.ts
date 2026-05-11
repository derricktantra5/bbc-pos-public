import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addStampsToMembership, redeemMemberReward } from "@/lib/membershipApi";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { items, paymentMethod, memberId, totalGross, locationId, discountAmount, rewardData } = body;
        // rewardData: { type: string; stamp: number } | null — reward applied at POS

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
            
            const stockDeductions: any[] = [];

            // Pre-fetch all recipes for the products being bought to calculate COGS and Stock Deduction
            for (const item of items) {
                const product = await tx.product.findUnique({
                    where: { id: item.productId },
                    include: { category: true,
                        recipes: {
                            include: { inventoryItem: true }
                        }
                    }
                });

                if (!product) throw new Error(`Product ${item.productId} not found`);

                let currentItemVariant = null;
                if (item.variantId) {
                    currentItemVariant = await tx.productVariant.findUnique({
                        where: { id: item.variantId },
                        include: { recipes: { include: { inventoryItem: true } } }
                    });
                }

                let basePrice = currentItemVariant ? currentItemVariant.price : product.basePrice;
                if (paymentMethod === "GRABFOOD") {
                    basePrice = currentItemVariant 
                        ? (currentItemVariant.grabPrice || (currentItemVariant.price * 1.2)) 
                        : (product.grabPrice || (product.basePrice * 1.2));
                } else if (paymentMethod === "GOFOOD") {
                    basePrice = currentItemVariant 
                        ? (currentItemVariant.gojekPrice || (currentItemVariant.price * 1.2)) 
                        : (product.gojekPrice || (product.basePrice * 1.2));
                } else if (paymentMethod === "BARISTA") {
                    // Per-product barista price (replaces global discount rate)
                    if (product.baristaEnabled && product.baristaPrice) {
                        basePrice = product.baristaPrice;
                    }
                }

                let modPrice = 0;
                if (item.modifiers && item.modifiers.options) {
                    // Pre-fetch modifier options from DB for accurate COGS + inventory qty
                    const modOptionIds = item.modifiers.options.map((o: any) => o.id).filter(Boolean);
                    const dbModOptions = modOptionIds.length > 0
                        ? await tx.modifierOption.findMany({
                            where: { id: { in: modOptionIds } },
                            include: { inventoryItem: { select: { id: true, averageCost: true } } },
                        })
                        : [];
                    const dbModMap = new Map(dbModOptions.map((o: any) => [o.id, o]));

                    modPrice = item.modifiers.options.reduce((sum: number, opt: any) => {
                        let delta = opt.priceDelta || 0;
                        if (paymentMethod === "GRABFOOD") delta = opt.grabPriceDelta || (delta > 0 ? delta * 1.2 : 0);
                        if (paymentMethod === "GOFOOD") delta = opt.gojekPriceDelta || (delta > 0 ? delta * 1.2 : 0);

                        // Queue modifier stock deductions — use DB data for accurate COGS
                        const dbOpt = dbModMap.get(opt.id);
                        const invItemId = dbOpt?.inventoryItemId || opt.inventoryItemId;
                        if (invItemId) {
                            const modInvQty = dbOpt?.inventoryQty || opt.inventoryQty || 1;
                            const modTotalQty = modInvQty * item.quantity;
                            const avgCost = dbOpt?.inventoryItem?.averageCost || 0;
                            stockDeductions.push({
                                inventoryItemId: invItemId,
                                quantity: modTotalQty,
                                avgCost,
                            });
                        }

                        return sum + delta;
                    }, 0);
                }

                const priceAtSale = basePrice + modPrice;

                transactionItemsData.push({
                    productId: product.id,
                    variantId: item.variantId || null,
                    quantity: item.quantity,
                    priceAtSale,
                    modifiers: item.modifiers ? (typeof item.modifiers === 'string' ? item.modifiers : JSON.stringify(item.modifiers)) : null
                });

                // If this is a Coffee or Non-Coffee drink, it counts towards the cups
                if (product.category?.name === "Coffee" || product.category?.name === "Non-Coffee") {
                    totalCups += item.quantity;
                }

                // Calculate COGS and Queue Stock Deductions based on BOM (Bill of Materials)
                const activeRecipes = (currentItemVariant && currentItemVariant.recipes && currentItemVariant.recipes.length > 0) 
                    ? currentItemVariant.recipes 
                    : (product.recipes || []);

                for (const recipeLine of activeRecipes) {
                    const requiredQtyPerCup = recipeLine.quantityNeeded;
                    const totalRequiredQty = requiredQtyPerCup * item.quantity;
                    const avgCost = recipeLine.inventoryItem.averageCost || 0;

                    stockDeductions.push({
                        inventoryItemId: recipeLine.inventoryItemId,
                        quantity: totalRequiredQty,
                        avgCost
                    });
                }
            }

            // Group modifiers and recipes deductions to get correct COGS for modifiers too
            const groupedDeductions: Record<string, { quantity: number; avgCost: number; purchaseUnit: string | null; unitsPerPkg: number }> = {};
            for (const ded of stockDeductions) {
                if (!groupedDeductions[ded.inventoryItemId]) {
                    const invItem = await tx.inventoryItem.findUnique({ where: { id: ded.inventoryItemId } });
                    groupedDeductions[ded.inventoryItemId] = {
                        quantity: 0,
                        avgCost: invItem?.averageCost || 0,
                        purchaseUnit: invItem?.purchaseUnit ?? null,
                        unitsPerPkg: invItem?.unitsPerPkg ?? 1,
                    };
                }
                groupedDeductions[ded.inventoryItemId].quantity += ded.quantity;
            }

            // Recalculate totalCogs cleanly from groupedDeductions!
            // COGS is always in recipe units: quantity (recipe unit) × averageCost (Rp per recipe unit)
            totalCogs = 0;
            for (const [invId, data] of Object.entries(groupedDeductions)) {
                totalCogs += data.quantity * data.avgCost;
            }

            // 3. Create the Transaction Record WITH Items
            const createdTransaction = await tx.transaction.create({
                  data: {
                      totalGross: Number(totalGross),
                      paymentMethod,
                      cogsTotal: totalCogs,
                      discountAmount: discountAmount ? Number(discountAmount) : 0,
                      memberId: memberId || null,
                      locationId: locationId,
                      items: {
                          create: transactionItemsData
                      }
                  },
              });

              // Apply grouped stock deductions to Stock and StockLedger
              for (const [invId, data] of Object.entries(groupedDeductions)) {
                  // Convert recipe-unit quantity → purchase-unit quantity for stock deduction
                  // e.g. 120 ml ÷ 19000 ml/GALON = 0.00632 GALON deducted from stock
                  const stockDeductQty = data.purchaseUnit
                      ? data.quantity / (data.unitsPerPkg || 1)
                      : data.quantity;

                  // Decrement stock in location
                  const currentStock = await tx.stock.findFirst({
                      where: { locationId: cafeLocation.id, inventoryItemId: invId }
                  });

                  if (currentStock) {
                      const updatedStock = await tx.stock.update({
                          where: { id: currentStock.id },
                          data: { quantity: { decrement: stockDeductQty } }
                      });

                      // Write Stock Ledger (quantity in purchase units, matching stock tracking)
                      await tx.stockLedger.create({
                          data: {
                              inventoryItemId: invId,
                              locationId: cafeLocation.id,
                              transactionType: "SALE",
                              referenceId: createdTransaction.id,
                              quantityChange: -stockDeductQty,
                              balance: updatedStock.quantity,
                              costAtTime: data.avgCost
                          }
                      });
                  }
              }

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

            // 5. Generate Ledger Journal Entries
            // Fetch required COAs dynamically (in a real production app these should be cached)
            const cashCoa = await tx.chartOfAccount.findUnique({ where: { code: "CASH-01" } }) || await tx.chartOfAccount.create({ data: { code: "CASH-01", name: "Cash & Bank", ledgerGroup: "CASH" } });
            const revCoa = await tx.chartOfAccount.findUnique({ where: { code: "REV-01" } }) || await tx.chartOfAccount.create({ data: { code: "REV-01", name: "Sales Revenue", ledgerGroup: "REVENUE" } });
            const cogsCoa = await tx.chartOfAccount.findUnique({ where: { code: "COGS-01" } }) || await tx.chartOfAccount.create({ data: { code: "COGS-01", name: "Cost of Goods Sold", ledgerGroup: "COGS" } });
            // Location-aware inventory COA (POS sales = cafe by default)
            const txLoc = await tx.location.findUnique({ where: { id: locationId } });
            const invCoaCode = txLoc?.type === "CAFE" ? "AS-07" : txLoc?.type === "WAREHOUSE" ? "AS-08" : "INV-01";
            const invCoa = await tx.chartOfAccount.findFirst({ where: { code: invCoaCode } })
                ?? await tx.chartOfAccount.findUnique({ where: { code: "INV-01" } })
                ?? await tx.chartOfAccount.create({ data: { code: "INV-01", name: "Inventory Asset", ledgerGroup: "ASSET" } });
            const discCoa = await tx.chartOfAccount.findUnique({ where: { code: "DISC-01" } }) || await tx.chartOfAccount.create({ data: { code: "DISC-01", name: "Sales Discount", ledgerGroup: "REVENUE_CONTRA" } });

            const journalLines = [];
            const grossSale = Number(totalGross);
            const discAmt = discountAmount ? Number(discountAmount) : 0;
            const revenueAmtTotal = grossSale + discAmt;

            // Read tax settings — only split if any tax is ON
            const settings = await tx.storeSetting.findFirst();
            const ppnEnabled = settings?.ppnEnabled && (settings?.ppnRate || 0) > 0;
            const serviceEnabled = settings?.serviceChargeEnabled && (settings?.serviceChargeRate || 0) > 0;
            const ppnRate = ppnEnabled ? (settings!.ppnRate / 100) : 0;
            const serviceRate = serviceEnabled ? (settings!.serviceChargeRate / 100) : 0;

            // Debit Cash/Bank equivalent to final amount received (already includes tax+service from client)
            journalLines.push({ coaId: cashCoa.id, debit: grossSale, credit: 0 });

            if (discAmt > 0) {
                journalLines.push({ coaId: discCoa.id, debit: discAmt, credit: 0 });
            }

            if (ppnEnabled || serviceEnabled) {
                // Back out tax + service from inclusive total to get base revenue
                // Inclusive: total = base × (1 + ppn + service)
                const totalMultiplier = 1 + ppnRate + serviceRate;
                const baseRevenue = revenueAmtTotal / totalMultiplier;
                const ppnAmount = baseRevenue * ppnRate;
                const serviceAmount = baseRevenue * serviceRate;

                journalLines.push({ coaId: revCoa.id, debit: 0, credit: baseRevenue });

                if (ppnEnabled && ppnAmount > 0) {
                    let ppnOutCoa = await tx.chartOfAccount.findFirst({ where: { code: "LI-PPN-OUT-01" } })
                        ?? await tx.chartOfAccount.create({ data: { code: "LI-PPN-OUT-01", name: "PPN Keluaran (Output Tax)", ledgerGroup: "LIABILITY" } });
                    journalLines.push({ coaId: ppnOutCoa.id, debit: 0, credit: ppnAmount });
                }
                if (serviceEnabled && serviceAmount > 0) {
                    let svcCoa = await tx.chartOfAccount.findFirst({ where: { code: "REV-SERVICE-01" } })
                        ?? await tx.chartOfAccount.create({ data: { code: "REV-SERVICE-01", name: "Service Charge Revenue", ledgerGroup: "REVENUE" } });
                    journalLines.push({ coaId: svcCoa.id, debit: 0, credit: serviceAmount });
                }
            } else {
                // Tax OFF: revenue = gross + discount (legacy behavior)
                journalLines.push({ coaId: revCoa.id, debit: 0, credit: revenueAmtTotal });
            }

            if (totalCogs > 0) {
                // Debit COGS
                journalLines.push({ coaId: cogsCoa.id, debit: totalCogs, credit: 0 });
                // Credit Inventory
                journalLines.push({ coaId: invCoa.id, debit: 0, credit: totalCogs });
            }

            const createdJournal = await tx.journalEntry.create({
                  data: {
                      referenceId: createdTransaction.id,
                      description: `POS Sale - ${createdTransaction.id.slice(-6)}`,
                      lines: {
                          create: journalLines
                      }
                  }
              });

              // Link to transaction
              await tx.transaction.update({
                  where: { id: createdTransaction.id },
                  data: { journalEntryId: createdJournal.id }
              });

              return createdTransaction;
        });

        // Fire-and-forget: sync stamps + reward redemption to live membership system
        if (memberId) {
            prisma.member.findUnique({ where: { id: memberId }, select: { phone: true } })
                .then((member) => {
                    if (member?.phone) {
                        // 1. Sync stamps
                        const cupCount = items.reduce((sum: number, item: { productId: string; quantity: number }) => sum + item.quantity, 0);
                        if (cupCount > 0) {
                            addStampsToMembership(member.phone, cupCount).catch((err: unknown) => {
                                console.error("[Checkout] Failed to sync stamps to membership API:", err);
                            });
                        }
                        // 2. Sync reward redemption — mark used reward as claimed in bbc-nodejs
                        if (rewardData?.type && rewardData?.stamp) {
                            redeemMemberReward(member.phone, [{ type: rewardData.type, stamp: rewardData.stamp }])
                                .catch((err: unknown) => {
                                    console.error("[Checkout] Failed to sync reward redemption:", err);
                                });
                        }
                    }
                })
                .catch((err: unknown) => {
                    console.error("[Checkout] Failed to look up member for sync:", err);
                });
        }

        return NextResponse.json(transactionResult, { status: 201 });
    } catch (error: any) {
        console.error("Checkout Transaction Error:", error);
        return NextResponse.json({ error: error.message || "Checkout failed due to an internal error." }, { status: 500 });
    }
}
