const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function serialize(obj) {
  return JSON.stringify(obj, (_, v) => typeof v === 'bigint' ? Number(v) : v, 2);
}

async function main() {
  const startOfMonth = new Date('2026-04-01');
  const endOfMonth = new Date('2026-05-01');

  const daily = await prisma.$queryRaw`
    SELECT 
      DATE(date) as day,
      COUNT(*) as tx_count,
      SUM(CASE WHEN status = 'COMPLETED' THEN total_gross ELSE 0 END) as sales
    FROM transactions
    WHERE date >= ${startOfMonth} AND date < ${endOfMonth} AND status = 'COMPLETED'
    GROUP BY DATE(date)
    ORDER BY day DESC
    LIMIT 10
  `;

  console.log('--- LAST 10 DAYS ---');
  console.log(serialize(daily));

  const range = await prisma.$queryRaw`
    SELECT 
      MIN(date) as earliest,
      MAX(date) as latest
    FROM transactions
    WHERE date >= ${startOfMonth} AND date < ${endOfMonth} AND status = 'COMPLETED'
  `;

  console.log('\n--- DATE RANGE ---');
  console.log(serialize(range));

  await prisma.$disconnect();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
