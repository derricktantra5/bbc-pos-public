const fs = require('fs');
let code = fs.readFileSync('src/components/ProductFormModal.tsx', 'utf8');

const replacement = `   useEffect(() => {
        if (initialData) {
            let parsedIds = [];
            try {
                if (typeof (initialData as any).modifierIds === "string") {
                    parsedIds = JSON.parse((initialData as any).modifierIds);
                } else if (Array.isArray(
initialData as any).modifierIds)) {
                    parsedIds = (initialData as any).modifierIds;
                }
            } catch(e) {}
            setFormData({ ...initialData, modifierIds: parsedIds });
        } else {
            setFormData({ name: "", categoryId: "", basePrice: 0, gojekPrice: 0, grabPrice: 0, imageUrl: "", hasModifiers: false, modifierIds: [] });
        }
    }, [initialData, isOpen])<`;

code = code.replace(/useEffect\(\(\) => \{\s*if \(initialData\) \{\s*setFormData\(initialData\);\s*\} else \{\s*setFormData\(\{ name: "", categoryId: "", basePrice: 0, gojekPrice: 0, grabPrice: 0,[\r\n\s]*imageUrl: "", hasModifiers: false \}\);\s*\}\s*\}, \[initialData, isOpen\]\);/, replacement);

const uiRegex = /<div className="flex items-center gap-2 mt-4">[\s\S]*?<input[\s\S]*?id="hasModifiers"[\s\S]*?Require Modifiers \(Ice & Sugar level\)[\s\S]*?<\/label>\s*<\/div>/;

const uiRep = `                   <div className="flex flex-col gap-2 mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="hasModifiers"
                                name="hasModifiers"
                                checked={formData.hasModifiers}
                                onChange={handleChange}
                                className="w-4 h-4 text-bbc-primary border-gray-300 rounded focus:ring-bbc-primary"
                            	/>
                            <label htmlFor="hasModifiers" className="text-sm font-semibold text-gray-700">
                                Require Modifiers
                            </label>
                        </div>
                        {formData.hasModifiers && (
                            <div className="pl-6 flex flex-col gap-2 mt-2 border-t border-gray-200 pt-2">
                                <p className="text-xs text-gray-500 font-medium mb-2">Select applicable modifiers:</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {modifiers.map(mod => (
                                        <label key={mod.id} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer bg-white p-2 rounded border border-gray-100 shadow-sm hover:border-bbc-primary/30 transition-colors">
                                            <input 
                                                type="checkbox" 
                                                checked={formData.modifierIds?.includes(mod.id) || false}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    let currentIds = formData.modifierIds || [];
                                                    if (checked) currentIds = [...currentIds, mod.id];
                                                    else currentIds = currentIds.filter(id => id !== mod.id);
                                                    setFormData(prev =>({ ...prev, modifierIds: currentIds }));
                                                }}
                                                className="w-4 h-4 rounded text-bbc-primary focus:ring-bbc-primary"
                                            />
                                            {mod.name}
                                        </label>
                                    }))
                                </div>
                            </div>
                        })
                    </div>`;

code = code.replace(uiRegex, uiRep);

fs.writeFileSync('src/components/ProductFormModal.tsx', code);