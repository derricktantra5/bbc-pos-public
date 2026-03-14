const fs = require('fs');
const filepath = 'src/app/api/purchase-orders/[id]/receive/route.ts';
let code = fs.readFileSync(filepath, 'utf-8');

const logCode = `                    // Log to StockLedger
                    const stockBalance = (existingStock?.quantity || 0) + quantityReceived;
                    await tx.stockLedger.create({
                        data: {
                            inventoryItemId: itemData.id,
                            locationId: po.locationId,
                            transactionType: 'PO_RECEIVE',
                            referenceId: receipt.id,
                            quantityChange: quantityReceived,
                            balance: stockBalance,
                            costAtTime: poItem.unitPrice
                        }
                    });`;

code = code.replace(
    /\/\/ Let\'s check Prisma schema for StockMovementLedger later or just create an InventoryLog/g,
    logCode
);
fs.writeFileSync(filepath, code);
