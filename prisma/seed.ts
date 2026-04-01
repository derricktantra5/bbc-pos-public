import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
    console.log("Start seeding...");

    // 0. Clean DB Helper (Optional, useful during testing)
    // await prisma.recipeDetail.deleteMany();
    // await prisma.product.deleteMany();
    // await prisma.category.deleteMany();
    // await prisma.stock.deleteMany();
    // await prisma.inventoryItem.deleteMany();
    // await prisma.employee.deleteMany();
    // await prisma.location.deleteMany();

    // 1. Create Locations (Cafe & Warehouse)
    let gudangUtama = await prisma.location.findFirst({ where: { name: "Gudang Utama BBS" } });
    if (!gudangUtama) {
        gudangUtama = await prisma.location.create({
            data: {
                name: "Gudang Utama BBS",
                type: "WAREHOUSE",
            },
        });
    }

    let cafeSerpong = await prisma.location.findFirst({ where: { name: "BBC Cafe Serpong" } });
    if (!cafeSerpong) {
        cafeSerpong = await prisma.location.create({
            data: {
                name: "BBC Cafe Serpong",
                type: "CAFE",
                latitude: -6.29054877320715,
                longitude: 106.63303639560576,
            },
        });
    }
    console.log("Locations seeded.");

    // 2. Seed real employees (idempotent — skip if already exist)
    const empSeedList = [
      { name: "Suji",    position: "HEADBAR",  wageType: "PER_SHIFT", shiftRate: 125000, baseSalary: 125000, pin: "1234" },
      { name: "Vera",    position: "FULLTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
      { name: "Antoni",  position: "FULLTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
      { name: "Steven",  position: "FULLTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
      { name: "Adellyo", position: "PARTTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
      { name: "Ezra",    position: "PARTTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
      { name: "Wen",     position: "PARTTIME",  wageType: "PER_SHIFT", shiftRate: 100000, baseSalary: 100000, pin: "1234" },
    ];
    for (const e of empSeedList) {
      const existing = await prisma.employee.findFirst({ where: { name: e.name } });
      if (!existing) {
        await prisma.employee.create({ data: { ...e, role: "BARISTA" } });
      }
    }
    console.log("Employees seeded.");

    // 3. Create Inventory Items (Raw: Milk, Sugar | Semi-Finished: Foam)
    const freshMilk = await prisma.inventoryItem.create({
        data: {
            name: "Fresh Milk Diamond",
            type: "INGREDIENT",
            unit: "ml",
            averageCost: 15, // Rp 15 per ml
        },
    });

    const liquidSugar = await prisma.inventoryItem.create({
        data: {
            name: "Liquid Sugar",
            type: "INGREDIENT",
            unit: "ml",
            averageCost: 10,
        },
    });

    const espressoShot = await prisma.inventoryItem.create({
        data: {
            name: "Espresso Shot",
            type: "INGREDIENT", // Changed from RAW to INGREDIENT to match phase 7
            unit: "ml",
            averageCost: 50,
        },
    });

    const macchiatoFoam = await prisma.inventoryItem.create({
        data: {
            name: "Macchiato Foam",
            type: "INGREDIENT", // Changed from SEMI_FINISHED to INGREDIENT
            unit: "ml",
            averageCost: 20, // (Milk + Sugar cost average)
        },
    });
    console.log("Inventory Items seeded.");

    // 4. Set Initial Stock at Cafe
    await prisma.stock.createMany({
        data: [
            {
                locationId: cafeSerpong.id,
                inventoryItemId: freshMilk.id,
                quantity: 10000, // 10 Liters
                bufferLimit: 2000,
            },
            {
                locationId: cafeSerpong.id,
                inventoryItemId: liquidSugar.id,
                quantity: 5000,
                bufferLimit: 1000,
            },
            {
                locationId: cafeSerpong.id,
                inventoryItemId: espressoShot.id,
                quantity: 2000,
                bufferLimit: 500,
            },
            {
                locationId: cafeSerpong.id,
                inventoryItemId: macchiatoFoam.id,
                quantity: 1000,
                bufferLimit: 500,
            },
            // Give warehouse some bulk stock
            {
                locationId: gudangUtama.id,
                inventoryItemId: freshMilk.id,
                quantity: 50000, // 50 Liters
                bufferLimit: 10000,
            },
        ],
    });
    console.log("Initial Stocks seeded.");

    // 5. Create Categories & Products & Recipes
    const coffeeCategory = await prisma.category.create({
        data: { name: "Coffee" }
    });

    const icedKopiSusu = await prisma.product.create({
        data: {
            name: "Iced Kopi Susu Aren",
            categoryId: coffeeCategory.id,
            basePrice: 20000,
            gojekPrice: 25000,
            grabPrice: 25000, // Replaced grabMarkup
        },
    });

    // Recipe for Kopi Susu
    await prisma.recipeDetail.createMany({
        data: [
            {
                productId: icedKopiSusu.id,
                inventoryItemId: espressoShot.id,
                quantityNeeded: 30, // 30ml
            },
            {
                productId: icedKopiSusu.id,
                inventoryItemId: freshMilk.id,
                quantityNeeded: 120, // 120ml
            },
            {
                productId: icedKopiSusu.id,
                inventoryItemId: liquidSugar.id,
                quantityNeeded: 20, // 20ml
            },
        ],
    });

    const macchiatoDrink = await prisma.product.create({
        data: {
            name: "Caramel Macchiato",
            categoryId: coffeeCategory.id,
            basePrice: 25000,
            gojekPrice: 31000,
            grabPrice: 31000,
        },
    });

    // Recipe for Macchiato (uses semi-finished Foam)
    await prisma.recipeDetail.createMany({
        data: [
            {
                productId: macchiatoDrink.id,
                inventoryItemId: espressoShot.id,
                quantityNeeded: 30,
            },
            {
                productId: macchiatoDrink.id,
                inventoryItemId: freshMilk.id,
                quantityNeeded: 100,
            },
            {
                productId: macchiatoDrink.id,
                inventoryItemId: macchiatoFoam.id, 
                quantityNeeded: 50,
            },
        ],
    });
    console.log("Products and Recipes seeded.");

    // 6. Create Default Chart of Accounts (COA)
    await prisma.chartOfAccount.createMany({
      data: [
        { code: "OP-01", name: "Listrik & Air", ledgerGroup: "OPERATIONAL" },
        { code: "OP-02", name: "Sewa Tempat", ledgerGroup: "OPERATIONAL" },
        { code: "OP-03", name: "Internet & Telp", ledgerGroup: "OPERATIONAL" },
        { code: "MK-01", name: "Iklan Sosmed", ledgerGroup: "MARKETING" },
        { code: "MK-02", name: "Cetak Banner", ledgerGroup: "MARKETING" },
        { code: "HR-01", name: "Gaji Karyawan", ledgerGroup: "HR" },
        { code: "HR-02", name: "Uang Makan", ledgerGroup: "HR" },
        { code: "AS-01", name: "Peralatan Mesin", ledgerGroup: "ASSET" },
        { code: "AS-02", name: "Renovasi", ledgerGroup: "ASSET" },
      ]
    });
    console.log("COA seeded.");

    // 7. Seed default Users (idempotent)
    const ownerExists = await prisma.user.findUnique({ where: { username: "owner" } });
    if (!ownerExists) {
        await prisma.user.create({
            data: {
                username: "owner",
                passwordHash: await bcrypt.hash("bbc2026!", 10),
                role: "OWNER",
            },
        });
        console.log("Default owner user created. username=owner password=bbc2026!");
    }

    const baristaExists = await prisma.user.findUnique({ where: { username: "barista" } });
    if (!baristaExists) {
        await prisma.user.create({
            data: {
                username: "barista",
                passwordHash: await bcrypt.hash("1234", 10),
                role: "BARISTA",
                employeeId: (await prisma.employee.findFirst({ where: { name: "Suji" } }))?.id ?? undefined,
            },
        });
        console.log("Default barista user created. username=barista PIN=1234");
    }
    console.log("Users seeded.");

    // 8. Seed ShiftTemplates (8 templates)
    const shiftTemplates = [
        { name: "Pagi Weekday",  positionType: "FULLTIME", dayType: "WEEKDAY",  startTime: "08:30", endTime: "16:45", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore Weekday",  positionType: "FULLTIME", dayType: "WEEKDAY",  startTime: "16:30", endTime: "00:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Pagi Weekend",  positionType: "FULLTIME", dayType: "WEEKEND",  startTime: "06:30", endTime: "14:45", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore Weekend",  positionType: "FULLTIME", dayType: "WEEKEND",  startTime: "14:30", endTime: "22:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Pagi (PT)",     positionType: "PARTTIME", dayType: "ALL",      startTime: "09:30", endTime: "17:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Middle",        positionType: "PARTTIME", dayType: "ALL",      startTime: "10:30", endTime: "18:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Sore (PT)",     positionType: "PARTTIME", dayType: "ALL",      startTime: "16:30", endTime: "00:30", isLongShift: false, lateToleranceMinutes: 0 },
        { name: "Malam",         positionType: "PARTTIME", dayType: "ALL",      startTime: "17:00", endTime: "01:00", isLongShift: false, lateToleranceMinutes: 0 },
    ];

    for (const st of shiftTemplates) {
        const existing = await prisma.shiftTemplate.findFirst({ where: { name: st.name } });
        if (!existing) {
            await prisma.shiftTemplate.create({ data: st });
        }
    }
    console.log("ShiftTemplates seeded.");

    // 9. Seed LatePenaltyRules (3 rules)
    const latePenaltyRules = [
        { minMinutes: 1,  maxMinutes: 10,  penaltyAmount: 10000 },
        { minMinutes: 11, maxMinutes: 30,  penaltyAmount: 30000 },
        { minMinutes: 31, maxMinutes: null, penaltyAmount: 50000 },
    ];

    for (const rule of latePenaltyRules) {
        const existing = await prisma.latePenaltyRule.findFirst({ where: { minMinutes: rule.minMinutes } });
        if (!existing) {
            await prisma.latePenaltyRule.create({ data: rule });
        }
    }
    console.log("LatePenaltyRules seeded.");

    // 10. Seed EmployeeAllowance + defaultDays for real employees
    // Real employees: Suji (HEADBAR), Vera/Antoni/Steven (FULLTIME), Adellyo/Ezra/Wen (PARTTIME)
    const allEmployees = await prisma.employee.findMany({ where: { deletedAt: null } });

    const DAYS_ALL = JSON.stringify(["MON","TUE","WED","THU","FRI","SAT","SUN"]);
    const DAYS_ADELLYO = JSON.stringify(["MON","TUE","WED","THU"]);
    const DAYS_WEN = JSON.stringify(["FRI","SAT","SUN"]);

    for (const emp of allEmployees) {
        // Determine defaultDays
        let defaultDays: string | null = null;
        const empNameLower = emp.name.toLowerCase();
        if (empNameLower.includes("adellyo")) {
            defaultDays = DAYS_ADELLYO;
        } else if (empNameLower.includes("wen")) {
            defaultDays = DAYS_WEN;
        } else if (["vera", "antoni", "steven", "suji", "ezra"].some(n => empNameLower.includes(n))) {
            defaultDays = DAYS_ALL;
        }

        if (defaultDays !== null) {
            await prisma.employee.update({ where: { id: emp.id }, data: { defaultDays } });
        }

        // Determine allowance by position
        const position = emp.position || "FULLTIME";
        let allowanceData: {
            mealPerShift: number;
            mealLongShiftX2: boolean;
            transportMonthly: number;
            revenueBonus: boolean;
            revenueBonusRate: number;
            punctualityBonus: number;
        };

        if (position === "HEADBAR") {
            allowanceData = { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 500000, revenueBonus: true, revenueBonusRate: 0.30, punctualityBonus: 250000 };
        } else if (position === "FULLTIME") {
            allowanceData = { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 500000, revenueBonus: true, revenueBonusRate: 0.233, punctualityBonus: 250000 };
        } else {
            // PARTTIME
            allowanceData = { mealPerShift: 25000, mealLongShiftX2: true, transportMonthly: 0, revenueBonus: false, revenueBonusRate: 0, punctualityBonus: 150000 };
        }

        const existingAllowance = await prisma.employeeAllowance.findUnique({ where: { employeeId: emp.id } });
        if (!existingAllowance) {
            await prisma.employeeAllowance.create({ data: { employeeId: emp.id, ...allowanceData } });
        }
    }
    console.log("EmployeeAllowances + defaultDays seeded.");

    console.log("Seeding finished.");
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