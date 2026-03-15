const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/layout.tsx', 'utf8');

code = code.replace(
    /import PosSidebar from "@\/components\/pos\/PosSidebar";/,
    `import PosSidebar from "@/components/pos/PosSidebar";\nimport ShiftGuard from "@/components/pos/ShiftGuard";`
);

code = code.replace(
    /<div className="flex flex-col h-screen bg-gray-50 bg-texture-light overflow-hidden">/g,
    `<ShiftGuard>\n            <div className="flex flex-col h-screen bg-gray-50 bg-texture-light overflow-hidden">`
);

code = code.replace(
    /<\/div>\n        <\/PosLocationProvider>/,
    `</div>\n            </ShiftGuard>\n        </PosLocationProvider>`
);

fs.writeFileSync('src/app/(pos)/layout.tsx', code);
