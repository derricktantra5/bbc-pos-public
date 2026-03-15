const fs = require('fs');
let code = fs.readFileSync('src/components/pos/PosSidebar.tsx', 'utf8');

code = code.replace(
    /const handleEndShift = \(\) => \{\n        if\(confirm\("Are you sure you want to end your shift\? This will log you out of POS."\)\) \{\n            \/\/ Placeholder for End Shift Logic\n            showAlert\("Shift ended successfully.", \{ type: "success" \}\);\n            setIsOpen\(false\);\n            window\.location\.href = "\/";\n        \}\n    \};/,
    `const handleEndShift = () => {\n        if(confirm("Are you sure you want to end your shift? This will log you out of POS.")) {\n            localStorage.removeItem("bbc_shift_status");\n            localStorage.removeItem("bbc_shift_opened_at");\n            localStorage.removeItem("bbc_shift_starting_cash");\n            showAlert("Shift ended successfully.", { type: "success" });\n            setIsOpen(false);\n            window.location.href = "/pos";\n        }\n    };`
);

fs.writeFileSync('src/components/pos/PosSidebar.tsx', code);