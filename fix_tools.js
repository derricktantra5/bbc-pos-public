const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/tools/page.tsx', 'utf8');
code = code.replace(/Today's Transactions/g, "Today&apos;s Transactions");
fs.writeFileSync('src/app/(pos)/pos/tools/page.tsx', code);
