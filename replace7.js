const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/transfer/page.tsx', 'utf8');

code = code.replace(
    /useEffect\(\(\) => \{\n    fetchData\(\);\n    const storedLoc = localStorage\.getItem\("bbc_pos_location_id"\);\n    if \(storedLoc\) \{\n      setToLocationId\(storedLoc\);\n    \}\n  \}, \[\]\);/,
    `useEffect(() => {
    fetchData();
    const storedLoc = localStorage.getItem("bbc_pos_location_id");
    if (storedLoc) {
      setToLocationId(storedLoc);
    }
  }, []);

  useEffect(() => {
    if (locations.length > 0) {
      const gudang = locations.find(l => l.name.toLowerCase().includes("gudang utama bbs"));
      if (gudang && !fromLocationId) {
        setFromLocationId(gudang.id);
      }
      const storedLoc = localStorage.getItem("bbc_pos_location_id");
      if (storedLoc && !toLocationId) {
        setToLocationId(storedLoc);
      }
    }
  }, [locations]);`
);

fs.writeFileSync('src/app/(pos)/pos/transfer/page.tsx', code);
