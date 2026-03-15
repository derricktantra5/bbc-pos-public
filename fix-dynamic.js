const fs = require('fs');

if (fs.existsSync('src/app/api/inventory/low-stock/route.ts')) {
    let content = fs.readFileSync('src/app/api/inventory/low-stock/route.ts', 'utf8');
    if (!content.includes('export const dynamic = "force-dynamic";')) {
        content = 'export const dynamic = "force-dynamic";\n' + content;
        fs.writeFileSync('src/app/api/inventory/low-stock/route.ts', content);
    }
}
