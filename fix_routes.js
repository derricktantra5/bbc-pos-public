const fs = require('fs');
let c1 = fs.readFileSync('src/app/api/products/route.ts', 'utf8');
c1 = c1.replace(/hasModifiers \s*}\s*=\s*body;/, 'hasModifiers, modifierIds } = body;');
c1 = c1.replace('hasModifiers: Boolean(hasModifiers),', 'hasModifiers: Boolean(hasModifiers),\n                modifierIds: modifierIds ? JSON.stringify(modifierIds) : null,');
fs.writeFileSync('src/app/api/products/route.ts', c1);

let c2 = fs.readFileSync('src/app/api/products/[id]/route.ts', 'utf8');
c2 = c2.replace(/hasModifiers \s*}\s*=\s*body;/, 'hasModifiers, modifierIds } = body;');
c2 = c2.replace('hasModifiers: Boolean(hasModifiers),', 'hasModifiers: Boolean(hasModifiers),\n                modifierIds: modifierIds ? JSON.stringify(modifierIds) : null,');
fs.writeFileSync('src/app/api/products/[id]/route.ts', c2);
