const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
    const d = await prisma.purchaseOrder.findFirst();
    console.log(Object.keys(d || {}));
}
main();
