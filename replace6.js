const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/batch/page.tsx', 'utf8');

code = code.replace(
    /onChange=\{\(e\) => setOutputQuantity\(e.target.value \? Number\(e.target.value\) \: ""\)\}/g,
    `onChange={(e) => {
                  let val = e.target.value;
                  if (val.includes('-')) val = val.replace('-', '');
                  setOutputQuantity(val ? Number(val) : "");
                }}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e') e.preventDefault();
                }}`
);

code = code.replace(
    /onChange=\{\(e\) => updateInput\(idx, "inputQuantity", e.target.value\)\}/g,
    `onChange={(e) => {
                      let val = e.target.value;
                      if (val.includes('-')) val = val.replace('-', '');
                      updateInput(idx, "inputQuantity", val);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e') e.preventDefault();
                    }}`
);

fs.writeFileSync('src/app/(pos)/pos/batch/page.tsx', code);
