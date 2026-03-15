const fs = require('fs');
let code = fs.readFileSync('src/app/(pos)/pos/page.tsx', 'utf8');

code = code.replace(
  /const subtotal = useMemo\(\(\) => \{\n        return cartItems\.reduce\(\(total, item\) => total \+ \(item\.product\.basePrice \* item\.quantity\), 0\);\n    \}, \[cartItems\]\);/,
  `const subtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + (opt.priceDelta || 0), 0);
            }
            return total + ((item.product.basePrice + modPrice) * item.quantity);
        }, 0);
    }, [cartItems]);`
);
code = code.replace(
  /const ojolSubtotal = useMemo\(\(\) => \{\n        return cartItems\.reduce\(\(total, item\) => \{\n            const price = item\.product\.grabPrice \|\| item\.product\.gojekPrice \|\| item\.product\.basePrice;\n            return total \+ \(price \* item\.quantity\);\n        \}, 0\);\n    \}, \[cartItems\]\);/,
  `const ojolSubtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const basePrice = item.product.grabPrice || item.product.gojekPrice || item.product.basePrice;
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + (opt.priceDelta || 0), 0);
            }
            return total + ((basePrice + modPrice) * item.quantity);
        }, 0);
    }, [cartItems]);`
);
code = code.replace(
  /<p className=\"text-bbc-primary font-bold text-sm mt-0.5\">Rp {item.product.basePrice.toLocaleString\(\"id-ID\"\)}<\/p>/g,
  `<p className="text-bbc-primary font-bold text-sm mt-0.5">Rp {(item.product.basePrice + (item.modifiers?.options?.reduce((s, o) => s + (o.priceDelta||0), 0) || 0)).toLocaleString("id-ID")}</p>`
);
fs.writeFileSync('src/app/(pos)/pos/page.tsx', code);