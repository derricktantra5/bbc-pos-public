const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/opname/page.tsx', 'utf8');

code = code.replace(
    /\{items.map\(item => \([\s\S]*?<\/div>\n            \)\)\}/,
    `{items.map(item => {
              const sysQty = item.stocks?.find((s: any) => s.locationId === locationId)?.quantity || 0;
              return (
                <div key={item.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm hover:border-bbc-primary/50 transition-colors">
                  <div className="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
                    <span className="font-bold text-gray-900 text-sm truncate pr-2">{item.name}</span>
                    <span className="text-[10px] px-2 py-0.5 bg-gray-200 text-gray-700 rounded text-center shrink-0 uppercase tracking-widest font-bold">{item.unit}</span>
                  </div>
                  
                  <div className="p-3 flex items-center gap-3">
                    <div className="flex-1 flex flex-col items-center p-2 bg-gray-50 rounded-lg border border-gray-100 gap-2">
                      <div className="text-[10px] text-gray-500 uppercase tracking-wide font-bold">Sistem</div>
                      <div className="font-mono text-lg font-bold text-gray-800">{sysQty}</div>
                      <button
                        type="button"
                        onClick={() => handleInputChange(item.id, String(sysQty))}
                        className="w-full text-[10px] font-bold bg-green-100 hover:bg-green-200 text-green-700 py-1.5 rounded transition-colors"
                      >
                        MATCH
                      </button>
                    </div>
                    
                    <div className="flex-none flex items-center text-gray-300">
                      <span className="text-xl font-bold">=</span>
                    </div>

                    <div className="flex-1 flex flex-col items-center">
                      <div className="text-[10px] text-bbc-primary uppercase tracking-wide font-bold mb-2">Fisik (Aktual)</div>
                      <input 
                        type="number" 
                        min="0" 
                        step="0.01"
                        placeholder="Qty"
                        value={opnameData[item.id] === undefined ? "" : opnameData[item.id]}
                        onChange={(e) => handleInputChange(item.id, e.target.value)}
                        className="w-full border-2 border-gray-200 focus:border-bbc-primary bg-white p-3 rounded-lg text-center font-mono font-bold text-lg text-bbc-primary transition-colors outline-none shadow-inner"
                      />
                    </div>
                  </div>
                </div>
              );
            })}`
);

fs.writeFileSync('src/app/(pos)/pos/opname/page.tsx', code);