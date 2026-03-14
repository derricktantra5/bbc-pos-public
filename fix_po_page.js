const fs = require('fs');
const path = 'src/app/(backoffice)/inventory/purchase-orders/page.tsx';
let code = fs.readFileSync(path, 'utf8');

// 1. Add Import
code = code.replace(
    'import PurchaseOrderFormModal from "@/components/PurchaseOrderFormModal";',
    `import PurchaseOrderFormModal from "@/components/PurchaseOrderFormModal";\nimport ReceivePOModal from "@/components/ReceivePOModal";`
);

// 2. Add State for partial PO modal
code = code.replace(
    'const [isModalOpen, setIsModalOpen] = useState(false);',
    `const [isModalOpen, setIsModalOpen] = useState(false);\n  const [receiveModalOpen, setReceiveModalOpen] = useState(false);\n  const [selectedPO, setSelectedPO] = useState<any>(null);`
);

// 3. Rewrite handleReceivePO
const newHandleReceive = `const handleReceivePO = (po: any) => {
    setSelectedPO(po);
    setReceiveModalOpen(true);
  };`;
code = code.replace(
    /const handleReceivePO = async \(id: string\) => {([\s\S]*?)};/m,
    newHandleReceive
);

// 4. In onClick, pass 'po' full object instead of po.id
code = code.replace(
    /onClick=\{\(\) => handleReceivePO\(po\.id\)\}/g,
    `onClick={() => handleReceivePO(po)}`
);

// 5. Append Modal component at the bottom before last div
code = code.replace(
    '</PurchaseOrderFormModal>',
    `</PurchaseOrderFormModal>\n\n        <ReceivePOModal\n          isOpen={receiveModalOpen}\n          po={selectedPO}\n          onClose={() => setReceiveModalOpen(false)}\n          onSuccess={() => {\n            setReceiveModalOpen(false);\n            fetchData();\n          }}\n        />`
);

fs.writeFileSync(path, code);
console.log("Rewrote PO UI page");