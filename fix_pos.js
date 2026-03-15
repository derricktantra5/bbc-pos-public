const fs = require('fs');

// We also need to fix PosHeader since it probably has a link to /pos/tools
let headerPath = 'src/components/pos/PosHeader.tsx';
if (fs.existsSync(headerPath)) {
    let content = fs.readFileSync(headerPath, 'utf8');
    content = content.replace(/href="\/pos\/tools"/g, 'href="/mobile/tools"'); 
    
    // Actually, tablet users shouldn't see a link to "tools" grid hub since they have a sidebar.
    // So let's look at what the header does:
    fs.writeFileSync(headerPath, content);
}
