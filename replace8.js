const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/transfer/page.tsx', 'utf8');

code = code.replace(
    /useEffect\(\(\) => \{\n    if \(locations\.length > 0\) \{\n      const gudang = locations\.find\(l => l\.name\.toLowerCase\(\)\.includes\("gudang utama bbs"\)\);\n      if \(gudang && !fromLocationId\) \{\n        setFromLocationId\(gudang\.id\);\n      \}\n      const storedLoc = localStorage\.getItem\("bbc_pos_location_id"\);\n      if \(storedLoc && !toLocationId\) \{\n        setToLocationId\(storedLoc\);\n      \}\n    \}\n  \}, \[locations\]\);/,
    `useEffect(() => {
    if (locations.length > 0) {
      const gudang = locations.find(l => l.name.toLowerCase().includes("gudang utama bbs"));
      const storedLoc = localStorage.getItem("bbc_pos_location_id");
      
      // Default to returning to Gudang Utama if requested by user feedback
      if (gudang && !toLocationId) {
        setToLocationId(gudang.id);
      }
      if (storedLoc && !fromLocationId) {
        setFromLocationId(storedLoc);
      }
    }
  }, [locations]);`
);
fs.writeFileSync('src/app/(pos)/pos/transfer/page.tsx', code);
