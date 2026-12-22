const fs = require('fs');
const path = require('path');
const { INITIAL_PRODUCTS, createProductSvg } = require('../../frontend/js/data');

const outDir = path.resolve(__dirname, '..', '..', 'frontend', 'assets', 'images', 'products');

function generate() {
  fs.mkdirSync(outDir, { recursive: true });

  const expectedFiles = new Set();
  for (let i = 0; i < INITIAL_PRODUCTS.length; i++) {
    const product = INITIAL_PRODUCTS[i];
    const fileName = `${product.sku.toLowerCase()}.svg`;
    expectedFiles.add(fileName);
    const svg = createProductSvg(product, i);
    fs.writeFileSync(path.join(outDir, fileName), svg, 'utf8');
  }

  // Dọn các file svg cũ không còn nằm trong danh sách (nếu có)
  for (const existing of fs.readdirSync(outDir)) {
    if (existing.endsWith('.svg') && !expectedFiles.has(existing)) {
      fs.unlinkSync(path.join(outDir, existing));
    }
  }

  console.log(`Generated ${expectedFiles.size} unique SVG product images in ${outDir}`);
}

if (require.main === module) {
  generate();
}

module.exports = generate;
