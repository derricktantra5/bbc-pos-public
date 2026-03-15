const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/transactions/page.tsx', 'utf8');

const importReplacement = `import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, AlertTriangle, FileText, CheckCircle, RefreshCcw, X } from "lucide-react";
import { useAlert } from "@/components/ui/AlertContext";

// Simple Void Modal Component
function VoidModal({ isOpen, onClose, onConfirm }: { isOpen: boolean, onClose: () => void, onConfirm: (reason: string) => void }) {
    const [reason, setReason] = useState("");
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-xl overflow-hidden p-6 animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-red-600 flex items-center gap-2"><AlertTriangle className="w-6 h-6"/> Void Transaction</h3>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full"><X className="w-5 h-5"/></button>
                </div>
                <p className="text-sm text-gray-500 mb-4">Please provide a reason (Alasan Batal) for voiding this transaction.</p>
                <input 
                    type="text" 
                    value={reason} 
                    onChange={e => setReason(e.target.value)} 
                    placeholder="e.g. Broken item, Customer cancelled..." 
                    className="w-full border-2 border-gray-200 rounded-xl p-3 mb-6 focus:border-red-500 outline-none transition-colors font-medium text-sm" 
                    autoFocus
                />
                <div className="flex gap-3">
                    <button onClick={onClose} className="flex-1 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                    <button onClick={() => { if(reason.trim()) onConfirm(reason); setReason(""); }} disabled={!reason.trim()} className="flex-1 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 disabled:opacity-50 transition-colors">Confirm Void</button>
                </div>
            </div>
        </div>
    );
}`;

code = code.replace(
    /import \{ useState, useEffect \} from "react";\s*import Link from "next\/link";\s*import \{ ArrowLeft, Clock, AlertTriangle, FileText, CheckCircle, RefreshCcw \} from "lucide-react";\s*import \{ useAlert \} from "@\/components\/ui\/AlertContext";/,
    importReplacement
);

code = code.replace(
    /const \{ showAlert \} = useAlert\(\);/,
    `const { showAlert } = useAlert();\n    const [voidModalOpen, setVoidModalOpen] = useState(false);\n    const [activeVoidId, setActiveVoidId] = useState<string | null>(null);`
);

code = code.replace(
    /const handleVoid = async \(id: string\) => \{\n        const reason = prompt\("Enter void reason \(Alasan Batal\):"\);\n        if \(\!reason\) return;\n/,
    `const handleVoid = async (id: string, reason: string) => {\n`
);

code = code.replace(
    /return \(\n        <div className="min-h-full bg-gray-50 flex items-start justify-center p-4">/,
    `return (
    <>
        <VoidModal 
            isOpen={voidModalOpen} 
            onClose={() => { setVoidModalOpen(false); setActiveVoidId(null); }} 
            onConfirm={(reason) => { 
                setVoidModalOpen(false); 
                if (activeVoidId) handleVoid(activeVoidId, reason); 
                setActiveVoidId(null);
            }} 
        />
        <div className="min-h-full bg-gray-50 flex items-start justify-center p-4">`
);

// Close the fragment at the end
code = code.replace(/        <\/div>\n    \);\n\}/, `        </div>\n    </>\n    );\n}`);

// Add onClick handler
code = code.replace(
    /onClick=\{\(\) => handleVoid\(t\.id\)\}/g,
    `onClick={() => { setActiveVoidId(t.id); setVoidModalOpen(true); }}`
);

fs.writeFileSync('src/app/(pos)/pos/transactions/page.tsx', code);
