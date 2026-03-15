const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/transactions/page.tsx', 'utf8');

code = code.replace(/showAlert\(, \{ type: "error" \}\);/g, 'showAlert("Error occurred", { type: "error" });');
code = code.replace(/showAlert\(, \{ type: "success" \}\);/g, 'showAlert("Success", { type: "success" });');

fs.writeFileSync('src/app/(pos)/pos/transactions/page.tsx', code);
