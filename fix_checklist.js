const fs = require('fs');
let text = fs.readFileSync('docs/4_master_checklist.md', 'utf8');

text = text.replace(
    /- \[ \] Purchase Orders: Support Partial Receiving \(Surat Jalan\/Receive partial\)\./,
    '- [x] Purchase Orders: Support Partial Receiving (Surat Jalan/Receive partial).'
);
text = text.replace(
    /- \[ \] PO Accounting: Recalculate \*Moving Average Cost\* EXACTLY at the moment partial physical goods arrive, NOT when PO is created\./,
    '- [x] PO Accounting: Recalculate *Moving Average Cost* EXACTLY at the moment partial physical goods arrive, NOT when PO is created.'
);
text = text.replace(
    /- \[ \] PO Auto-Journal: Auto-generate Ledger entries on PO Receipt \(Debit Inventory Asset, Credit AP Hutang \/ Cash\)\./,
    '- [x] PO Auto-Journal: Auto-generate Ledger entries on PO Receipt (Debit Inventory Asset, Credit AP Hutang / Cash).'
);

fs.writeFileSync('docs/4_master_checklist.md', text);
