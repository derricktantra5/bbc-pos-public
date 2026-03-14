const fs = require('fs');

let schema = fs.readFileSync('prisma/schema.prisma', 'utf8');

const newLedgerModels = `
// ============================================
// GENERAL LEDGER (DOUBLE-ENTRY)
// ============================================

model JournalEntry {
  id          String   @id @default(uuid())
  date        DateTime @default(now())
  referenceId String?  @map("reference_id") // ID of POS transaction, PO receipt, etc
  description String   @db.Text
  
  lines       JournalLine[]

  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@map("journal_entries")
}

model JournalLine {
  id              String   @id @default(uuid())
  journalEntryId  String   @map("journal_entry_id")
  coaId           String   @map("coa_id")
  debit           Float    @default(0)
  credit          Float    @default(0)

  journalEntry    JournalEntry   @relation(fields: [journalEntryId], references: [id], onDelete: Cascade)
  coa             ChartOfAccount @relation(fields: [coaId], references: [id])

  @@map("journal_lines")
}
`;

if(!schema.includes('model JournalEntry')) {
    schema = schema + "\n" + newLedgerModels;

    // Add relation to ChartOfAccount model
    schema = schema.replace(
        /(  expenses Expense\[\])/,
        "$1\n  journalLines JournalLine[]"
    );

    fs.writeFileSync('prisma/schema.prisma', schema);
    console.log('Schema patched for JournalEntry.');
} else {
    console.log('JournalEntry already exists');
}
