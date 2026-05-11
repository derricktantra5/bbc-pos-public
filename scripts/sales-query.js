const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function serialize(obj) {
  return JSON.stringify(obj, (_, v) => typeof v === 'bigint' ? Number(v) : v, 2);
}

async function main() {
  const startOfMonth = new Date('2026-04-01');
  const endOfMonth = new Date('2026-05-01');

  const summary = await prisma.$queryRaw`
    SELECT 
      COUNT(*) as total_transactions,
      SUM(CASE WHEN status = 'COMPLETED' THEN total_gross ELSE 0 END) as completed_sales,
      SUM(CASE WHEN status = 'VOIDED' THEN 1 ELSE 0 END) as voided_count,
      SUM(CASE WHEN status = 'VOIDED' THEN total_gross ELSE 0 END) as voided_amount,
      SUM(CASE WHEN status = 'COMPLETED' THEN cogs_total ELSE 0 END) as total_cogs,
      SUM(CASE WHEN status = 'COMPLETED' THEN tax_amount ELSE 0 END) as total_tax,
      SUM(CASE WHEN status = 'COMPLETED' THEN discount_amount ELSE 0 END) as total_discount
    FROM transactions
    WHERE date >= ${startOfMonth} AND date < ${endOfMonth}
  `;

  console.log('--- SUMMARY ---');
  console.log(serialize(summary));

  const byMethod = await prisma.$queryRaw`
    SELECT 
      payment_method as paymentMethod,
      SUM(total_gross) as method_total,
      COUNT(*) as method_count
    FROM transactions
    WHERE date >= ${startOfMonth} AND date < ${endOfMonth} AND status = 'COMPLETED'
    GROUP BY payment_method
    ORDER BY method_total DESC
  `;

  console.log('\n--- BY PAYMENT METHOD ---');
  console.log(serialize(byMethod));

  await prisma.$disconnect();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
