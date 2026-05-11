// migration script: data migration for cash_advances table
// Run after Prisma migration is applied
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    // Migrate existing cash advances: total_amount = amount, paid_amount = 0, monthly_deduction = NULL
    const result = await prisma.$executeRaw`
        UPDATE cash_advances
        SET total_amount = amount,
            paid_amount = 0,
            monthly_deduction = NULL
        WHERE total_amount IS NULL OR total_amount = 0
    `;
    console.log(`Migrated ${result} cash advance records.`);
}

main()
    .catch((e) => { console.error(e); process.exit(1); })
    .finally(async () => { await prisma.$disconnect(); });
