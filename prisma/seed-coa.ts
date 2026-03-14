import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Start seeding exactly 28 COA subsets...");

    const coaList = [
        // Operational
        { code: "OP-01", name: "Maintenance", ledgerGroup: "OPERATIONAL" },
        { code: "OP-02", name: "Transportation", ledgerGroup: "OPERATIONAL" },
        { code: "OP-03", name: "Electricity", ledgerGroup: "OPERATIONAL" },
        { code: "OP-04", name: "IPL", ledgerGroup: "OPERATIONAL" },
        { code: "OP-05", name: "Store Supplies", ledgerGroup: "OPERATIONAL" },
        { code: "OP-06", name: "Bank Administration", ledgerGroup: "OPERATIONAL" },
        { code: "OP-07", name: "PB1", ledgerGroup: "OPERATIONAL" },
        { code: "OP-08", name: "Tax", ledgerGroup: "OPERATIONAL" },
        { code: "OP-09", name: "Water Expense", ledgerGroup: "OPERATIONAL" },
        { code: "OP-10", name: "Ice Expense", ledgerGroup: "OPERATIONAL" },
        { code: "OP-11", name: "Subscriptions", ledgerGroup: "OPERATIONAL" },
        { code: "OP-12", name: "Rent Expenses", ledgerGroup: "OPERATIONAL" },
        { code: "OP-13", name: "Other Expenses", ledgerGroup: "OPERATIONAL" },
        { code: "OP-14", name: "R&D", ledgerGroup: "OPERATIONAL" },
        { code: "OP-15", name: "Office Supplies", ledgerGroup: "OPERATIONAL" },
        // Marketing
        { code: "MK-01", name: "Ads", ledgerGroup: "MARKETING" },
        { code: "MK-02", name: "KOL", ledgerGroup: "MARKETING" },
        { code: "MK-03", name: "Printing Promotion", ledgerGroup: "MARKETING" },
        { code: "MK-04", name: "Decoration Expense", ledgerGroup: "MARKETING" },
        { code: "MK-05", name: "Marketing Item", ledgerGroup: "MARKETING" },
        // HR
        { code: "HR-01", name: "Gaji Karyawan", ledgerGroup: "HR" },
        { code: "HR-02", name: "Job Hiring", ledgerGroup: "HR" },
        { code: "HR-03", name: "Employee Treats", ledgerGroup: "HR" },
        { code: "HR-04", name: "Employee Uniform", ledgerGroup: "HR" },
        { code: "HR-05", name: "Kasbon", ledgerGroup: "HR" },
        { code: "HR-06", name: "Devidend", ledgerGroup: "HR" },
        // Assets
        { code: "AS-01", name: "Inventory", ledgerGroup: "ASSET" },
        { code: "AS-02", name: "Equipment & Supplies", ledgerGroup: "ASSET" },
        { code: "AS-03", name: "IQOS", ledgerGroup: "ASSET" },
        { code: "AS-04", name: "Packaging", ledgerGroup: "ASSET" },
        { code: "AS-05", name: "Asset", ledgerGroup: "ASSET" },
        { code: "AS-06", name: "Refund", ledgerGroup: "ASSET" },
        { code: "AS-07", name: "Koto Koto", ledgerGroup: "ASSET" }
    ];

    for (const coa of coaList) {
        await prisma.chartOfAccount.upsert({
            where: { code: coa.code },
            update: { name: coa.name, ledgerGroup: coa.ledgerGroup },
            create: coa
        });
    }

    console.log(`Seeded ${coaList.length} COA subsets completely.`);
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });