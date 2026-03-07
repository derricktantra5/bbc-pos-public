import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Start seeding...");

    // 1. Create Locations (Cafe & Warehouse)
    const gudangUtama = await prisma.location.create({
        data: {
            name: "Gudang Utama BBS",
            type: "WAREHOUSE",
        },
    });

    const cafeSerpong = await prisma.location.create({
        data: {
            name: "BBC Cafe Serpong",
            type: "CAFE",
        },
    });
    console.log("Locations seeded.");

    // 2. Create Employees (Dummy Admin & Barista)
    const admin = await prisma.employee.create({
        data: {
            name: "Admin Finance",
            baseSalary: 5000000,
        },
    });

    const barista = await prisma.employee.create({
        data: {
            name: "Budi Barista",
            baseSalary: 3500000,
        },
    });
    console.log("Employees seeded.");

    // 3. Create Inventory Items (Raw: Milk, Sugar | Semi-Finished: Foam)
    const freshMilk = await prisma.inventoryItem.create({
        data: {
            name: "Fresh Milk Diamond",
            type: "RAW",
            unit: "ml",
            averageCost: 15, // Rp 15 per ml
        },
    });

    const liquidSugar = await prisma.inventoryItem.create({
        data: {
            name: "Liquid Sugar",
            type: "RAW",
            unit: "ml",
            averageCost: 10,
        },
    });

    const espressoShot = await prisma.inventoryItem.create({
        data: {
            name: "Espresso Shot",
            type: "RAW",
            unit: "ml",
            averageCost: 50,
        },
    });

    const macchiatoFoam = await prisma.inventoryItem.create({
        data: {
            name: "Macchiato Foam",
            type: "SEMI_FINISHED",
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

    // 5. Create Products & Recipes
    const icedKopiSusu = await prisma.product.create({
        data: {
            name: "Iced Kopi Susu Aren",
            category: "Coffee",
            basePrice: 20000,
            grabMarkup: 5000, // Price on Grab is 25000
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
            category: "Coffee",
            basePrice: 25000,
            grabMarkup: 6000, // Price on Grab is 31000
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
                inventoryItemId: macchiatoFoam.id, // Uses Semi-Finished
                quantityNeeded: 50,
            },
        ],
    });
    console.log("Products and Recipes seeded.");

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
