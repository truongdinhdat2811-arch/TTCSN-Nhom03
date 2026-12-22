const db = require('../config/db');

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatVND(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(amount || 0))} ₫`;
}

function parseProductRow(p) {
  let specs = {};
  if (p.specs_json) {
    try {
      specs = typeof p.specs_json === 'string' ? JSON.parse(p.specs_json) : p.specs_json;
    } catch (e) {
      specs = {};
    }
  }
  const specsText = Object.entries(specs)
    .map(([k, v]) => `${k} ${v}`)
    .join(' ');
  const searchBlob = normalizeText(
    `${p.name} ${p.brand} ${p.category_name || p.category_id} ${p.sku} ${specsText} ${p.description || ''}`
  );
  const nameNorm = normalizeText(p.name);

  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    nameNorm,
    brand: p.brand,
    brandNorm: normalizeText(p.brand),
    category: p.category_id,
    categoryName: p.category_name || p.category_id,
    price: Number(p.price),
    originalPrice: p.original_price ? Number(p.original_price) : null,
    discountPercent: Number(p.discount_percent || 0),
    stock: Number(p.stock || 0),
    image: p.image,
    fallbackImage: p.fallback_image || '',
    description: p.description || '',
    specs,
    searchBlob,
    featured: Boolean(p.is_featured),
    bestSeller: Boolean(p.is_bestseller)
  };
}

function toRecommendationCard(product) {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    categoryName: product.categoryName,
    price: product.price,
    originalPrice: product.originalPrice,
    stock: product.stock,
    image: product.image,
    fallbackImage: product.fallbackImage
  };
}

function parsePriceValue(numStr, unit, decimalSuffix = '') {
  const normalizedUnit = normalizeText(unit);
  if (decimalSuffix) {
    const whole = parseInt(numStr, 10);
    const frac = parseFloat(`0.${decimalSuffix}`);
    if (Number.isNaN(whole) || Number.isNaN(frac)) return null;
    const val = whole + frac;
    if (normalizedUnit.startsWith('k') || normalizedUnit.includes('nghin')) {
      return Math.round(val * 1000);
    }
    return Math.round(val * 1000000);
  }
  const numeric = parseFloat(String(numStr).replace(',', '.'));
  if (Number.isNaN(numeric) || numeric <= 0) return null;
  if (normalizedUnit.startsWith('k') || normalizedUnit.includes('nghin')) {
    return Math.round(numeric * 1000);
  }
  return Math.round(numeric * 1000000);
}

/**
 * Hỗ trợ nhiều cách viết ngân sách tiếng Việt:
 * - "15 - 20 triệu", "từ 10tr đến 15tr", "500k - 1tr5"
 * - "dưới 20 triệu", "không quá 1tr5", "tối đa 30 củ"
 * - "trên 25 triệu", "từ 15tr"
 * - "tầm 17tr", "15tr5", "1tr2", "800k"
 */
function extractBudget(norm) {
  // Chuẩn hóa kiểu "1tr5" -> "1.5tr", "15trieu5" -> "15.5trieu"
  const pre = norm.replace(/(\d+)\s*(trieu|tr|cu|m)\s*(\d)\b/gi, '$1.$3$2');
  const unitPattern = '(trieu|tr|cu|m|k|nghin)';

  const rangeRegex = new RegExp(
    `(?:tu\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(?:${unitPattern})?\\s*(?:-|den|toi|~)\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}\\b`,
    'i'
  );
  const rangeMatch = pre.match(rangeRegex);
  if (rangeMatch) {
    const unit2 = rangeMatch[4];
    const unit1 = rangeMatch[2] || unit2;
    const min = parsePriceValue(rangeMatch[1], unit1);
    const max = parsePriceValue(rangeMatch[3], unit2);
    if (min && max) {
      return { min: Math.min(min, max), max: Math.max(min, max), target: Math.round((min + max) / 2) };
    }
  }

  const maxRegex = new RegExp(
    `(?:duoi|toi da|khong qua|nho hon|it hon|<=|<|max)\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}\\b`,
    'i'
  );
  const maxMatch = pre.match(maxRegex);
  if (maxMatch) {
    const max = parsePriceValue(maxMatch[1], maxMatch[2]);
    if (max) return { min: null, max, target: max };
  }

  const minRegex = new RegExp(
    `(?:tren|tu|lon hon|hon|>=|>|min)\\s*(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}\\b`,
    'i'
  );
  const minMatch = pre.match(minRegex);
  if (minMatch) {
    const min = parsePriceValue(minMatch[1], minMatch[2]);
    if (min) return { min, max: null, target: min };
  }

  const approxRegex = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unitPattern}\\b`, 'i');
  const approxMatch = pre.match(approxRegex);
  if (approxMatch) {
    const target = parsePriceValue(approxMatch[1], approxMatch[2]);
    if (target) {
      return {
        min: Math.round(target * 0.72),
        max: Math.round(target * 1.22),
        target,
        isApprox: true
      };
    }
  }

  return null;
}

function detectAccessorySubType(norm) {
  const wantsMouse = /\bchuot\b|\bmouse\b|\bsuperlight\b|\bviper\b|\bdeathadder\b|\bmx master\b|\bg304\b|\bg502\b/.test(norm);
  const wantsKeyboard = /\bban phim\b|\bphim co\b|\bkeyboard\b|\bkeychron\b|\baula\b|\bfl-esports\b|\bakko\b|\bhuntsman\b|\bblackwidow\b/.test(norm);
  if (wantsMouse && !wantsKeyboard) return 'mouse';
  if (wantsKeyboard && !wantsMouse) return 'keyboard';
  return null;
}

function detectCategories(norm) {
  const categories = new Set();

  if (/\blaptop\b|\bmay tinh xach tay\b|\bmacbook\b|\binspiron\b|\brog strix\b|\bpredator\b|\bthinkpad\b|\bzenbook\b|\bvivobook\b|\blegion\b|\btuf\b|\bkatana\b|\bnitro\b/.test(norm)) {
    if (/\bgaming\b|\bchoi game\b|\bgame\b|\bdo hoa\b|\brtx\b|\brog\b|\bpredator\b|\blegion\b|\btuf\b|\bkatana\b|\bnitro\b/.test(norm)) {
      categories.add('laptop-gaming');
    }
    if (/\bvan phong\b|\bhoc tap\b|\bsinh vien\b|\bmong nhe\b|\bmacbook\b|\binspiron\b|\bthinkpad\b|\bzenbook\b|\bvivobook\b|\bcode\b|\blap trinh\b/.test(norm)) {
      categories.add('laptop-van-phong');
    }
    if (categories.size === 0) {
      categories.add('laptop-gaming');
      categories.add('laptop-van-phong');
    }
  }

  if (/\bpc\b|\bmay bo\b|\bmay ban\b|\bmay cay\b|\bcase\b|\bthung may\b|\bbuild pc\b|\brap pc\b|\brap may\b/.test(norm)) {
    if (/\bgaming\b|\bchoi game\b|\bgame\b|\brtx\b|\bdo hoa\b|\brender\b|\bstream\b/.test(norm)) {
      categories.add('pc-gaming');
    }
    if (/\bvan phong\b|\bhoc tap\b|\bke toan\b|\bco ban\b|\bworkstation nhe\b/.test(norm)) {
      categories.add('pc-van-phong');
    }
    if (!categories.has('pc-gaming') && !categories.has('pc-van-phong')) {
      categories.add('pc-gaming');
      categories.add('pc-van-phong');
    }
  }

  if (/\bvga\b|\bcard do hoa\b|\bcard man hinh\b|\bgpu\b|\b4090\b|\b4080\b|\b4070\b|\b4060\b|\b3060\b|\b1660\b|\brx 7\d{3}\b/.test(norm)) {
    // Chỉ thêm vga nếu người dùng không hỏi rõ laptop/pc nguyên bộ
    if (!categories.has('laptop-gaming') && !categories.has('pc-gaming')) {
      categories.add('vga');
    }
  }
  if (/\bmainboard\b|\bbo mach chu\b|\bmain\b|\bh610\b|\bb760\b|\bz790\b|\bb650\b|\bx670\b/.test(norm)) {
    categories.add('mainboard');
  }
  if (/\bcpu\b|\bvi xu ly\b|\bbo xu ly\b|\bchip\b|\b14900k\b|\b14700k\b|\b14600k\b|\b13600k\b|\b12400f\b|\b7800x3d\b|\b7600x?\b|\b7950x\b|\blga1700\b|\bam5\b/.test(norm)) {
    if (!categories.has('laptop-gaming') && !categories.has('laptop-van-phong') && !categories.has('pc-gaming') && !categories.has('pc-van-phong')) {
      categories.add('cpu');
    }
  }
  if (/\bman hinh\b|\bmonitor\b|\bultragear\b|\bultrasharp\b|\b165hz\b|\b120hz\b|\b144hz\b|\b240hz\b|\b27 inch\b|\b24 inch\b/.test(norm)) {
    categories.add('man-hinh');
  }
  if (/\bram\b|\bddr5\b|\bddr4\b|\bbo nho trong\b/.test(norm) && !categories.has('laptop-gaming') && !categories.has('laptop-van-phong') && !categories.has('pc-gaming') && !categories.has('pc-van-phong')) {
    categories.add('ram');
  }
  if (/\bssd\b|\bhdd\b|\bo cung\b|\bnvme\b|\b990 pro\b|\b980 pro\b/.test(norm) && !categories.has('laptop-gaming') && !categories.has('laptop-van-phong') && !categories.has('pc-gaming') && !categories.has('pc-van-phong')) {
    categories.add('ssd');
  }
  if (/\bban phim\b|\bphim co\b|\bchuot\b|\bphu kien\b|\blogitech\b|\bfl-esports\b|\brazer\b|\baula\b|\bkeychron\b|\bkeyboard\b|\bmouse\b/.test(norm)) {
    categories.add('phu-kien');
  }

  return Array.from(categories);
}

function detectUseCases(norm) {
  return {
    gaming: /\bgame\b|\bgaming\b|\bchoi\b|\bvalorant\b|\bcs2\b|\blol\b|\blien minh\b|\bpubg\b|\bcyberpunk\b|\bgta\b|\bfps\b|\baaa\b|\bfo4\b|\bfc online\b/.test(norm),
    office: /\bvan phong\b|\bhoc tap\b|\bsinh vien\b|\bword\b|\bexcel\b|\bke toan\b|\bmong nhe\b|\bdi chuyen\b|\bpin trau\b/.test(norm),
    creator: /\bdo hoa\b|\brender\b|\bedit\b|\bvideo\b|\bpremiere\b|\bphotoshop\b|\bblender\b|\bautocad\b|\bcad\b|\b3d\b|\blap trinh\b|\bcode\b|\bthiet ke\b|\bai\b|\bchinh sua anh\b/.test(norm)
  };
}

function detectIntents(norm) {
  return {
    greeting: /^(xin chao|chao|hello|hi|hey|alo|bot oi|tro ly|cho minh hoi|shop oi)\b/.test(norm) && norm.split(' ').length <= 6
      || /\bban la ai\b|\blam duoc gi\b|\bho tro gi\b/.test(norm),
    thanks: /^(cam on|thank|thanks|ok cam on|tuyet voi|tot qua|bye|tam biet)\b/.test(norm),
    comparison: /\bso sanh\b|\bkhac gi\b|\bkhac nhau\b|\bnen chon\b|\bhay la\b|\bvs\b|\bvoi\b.*\bcon nao\b|\bchon con nao\b/.test(norm),
    askPrice: /\bgia bao nhieu\b|\bbao nhieu tien\b|\bgia sao\b|\bgia the nao\b|\bnhieu tien\b|\bgia cua\b/.test(norm),
    askStock: /\bcon hang\b|\bhet hang\b|\bco san\b|\bton kho\b|\bcon khong\b|\bcon bao nhieu\b/.test(norm),
    askSpecs: /\bthong so\b|\bcau hinh\b|\bchi tiet\b|\bdanh gia\b|\breview\b|\bco manh khong\b|\bchoi duoc\b|\bchay duoc\b/.test(norm),
    cheapest: /\bre nhat\b|\bgia re\b|\bthap nhat\b|\btiet kiem\b|\bre hon\b/.test(norm),
    mostExpensive: /\bdat nhat\b|\bcao cap nhat\b|\bmanh nhat\b|\bxin nhat\b|\bkhung nhat\b|\bflagship\b/.test(norm),
    bestSeller: /\bban chay\b|\bpho bien\b|\bduoc mua nhieu\b|\bhot nhat\b|\bnoi bat\b/.test(norm),
    discount: /\bgiam gia\b|\bkhuyen mai\b|\bsale\b|\buu dai\b|\bdeal\b/.test(norm),
    buildPc: /\bbuild pc\b|\brap pc\b|\brap may\b|\bbuild cau hinh\b|\btu van build\b|\blap rap\b/.test(norm),
    storePolicy: /\bbao hanh\b|\btra gop\b|\bgiao hang\b|\bvan chuyen\b|\bthanh toan\b|\bvnpay\b|\bcod\b|\bdoi tra\b|\bhotline\b|\bdia chi\b|\blien he\b|\bhuy don\b|\btra cuu don\b|\bquen mat khau\b/.test(norm),
    followUpRef: /\bcon dau\b|\bmau dau\b|\bcon thu nhat\b|\bso 1\b|\bcon thu hai\b|\bso 2\b|\bcon thu ba\b|\bso 3\b|\bsan pham nay\b|\bmay nay\b|\bcon nay\b|\bmau nay\b|\bcon do\b/.test(norm)
  };
}

const STOP_WORDS = new Set([
  'may', 'tinh', 'cho', 'voi', 'nao', 'nen', 'mua', 'tam', 'gia', 'trieu', 'can', 'giup',
  'minh', 'toi', 'ban', 'nhu', 'cua', 'shop', 'ben', 'khong', 'duoc', 'nhieu', 'bao', 'tien',
  'hay', 'hon', 'nhat', 'mot', 'hai', 'cac', 'nhung', 'nay', 'kia', 'con', 'mau', 'san', 'pham',
  'tu', 'van', 'tim', 'xem', 'hoi', 'co', 'hang', 'khac', 're', 'dat', 'manh', 'tot', 'dep', 'vua',
  'so', 'sanh', 'giua', 'va', 'hoac', 'la', 'the', 'sao', 'nhe', 'nha', 'oi', 'em', 'anh', 'chi'
]);

function extractMeaningfulTokens(norm) {
  return norm
    .replace(/[^a-z0-9\s.-]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

/**
 * Tìm sản phẩm được nhắc trực tiếp trong câu hỏi theo tên/model/SKU.
 */
function findExplicitlyMentionedProducts(norm, products) {
  const tokens = extractMeaningfulTokens(norm);
  if (tokens.length === 0) return [];

  const scored = [];
  for (const p of products) {
    let score = 0;
    const skuNorm = normalizeText(p.sku);
    if (skuNorm && norm.includes(skuNorm)) {
      score += 100;
    }

    // Khớp trực tiếp tên sản phẩm (bỏ dấu)
    const nameTokens = p.nameNorm
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 2 && !STOP_WORDS.has(t));

    let matchedNameTokens = 0;
    for (const nt of nameTokens) {
      if (nt.length >= 2 && new RegExp(`\\b${nt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(norm)) {
        matchedNameTokens += 1;
        // Ưu tiên rất cao cho mã model có cả chữ và số (vd: g16, 4070, 14900k, 7800x3d, u2424h, g502, m2)
        const isModelCode = /[a-z]/.test(nt) && /\d/.test(nt);
        score += isModelCode ? 50 : 9;
      }
    }

    // Kiểm tra cụm model liền nhau (vd: "macbook air m2", "rog strix", "rtx 4070")
    if (matchedNameTokens >= 2) {
      score += matchedNameTokens * 8;
    }

    if (score >= 26) {
      scored.push({ product: p, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.product.stock - a.product.stock)
    .map(item => item.product);
}

/**
 * Rút trích ngữ cảnh từ lịch sử hội thoại gần nhất (khi người dùng hỏi nối tiếp:
 * "tầm 20 triệu thôi", "rẻ hơn nữa đi", "con số 1 còn hàng không?").
 */
function extractContextFromHistory(history, products) {
  if (!Array.isArray(history) || history.length === 0) {
    return { inheritedCategories: [], inheritedSubType: null, inheritedUseCases: null, lastMentionedProducts: [] };
  }

  const recentUserTexts = history
    .filter(m => m && m.role === 'user' && m.content)
    .slice(-3)
    .map(m => normalizeText(m.content));

  let inheritedCategories = [];
  let inheritedSubType = null;
  let inheritedUseCases = null;

  for (let i = recentUserTexts.length - 1; i >= 0; i--) {
    const t = recentUserTexts[i];
    if (inheritedCategories.length === 0) {
      const cats = detectCategories(t);
      if (cats.length > 0) inheritedCategories = cats;
    }
    if (!inheritedSubType) {
      const sub = detectAccessorySubType(t);
      if (sub) inheritedSubType = sub;
    }
    if (!inheritedUseCases) {
      const uc = detectUseCases(t);
      if (uc.gaming || uc.office || uc.creator) inheritedUseCases = uc;
    }
  }

  // Lấy các sản phẩm bot vừa gợi ý ở tin nhắn assistant gần nhất (theo thứ tự xuất hiện)
  const lastAssistant = [...history].reverse().find(m => m && m.role === 'assistant' && m.content);
  const lastMentionedProducts = [];
  if (lastAssistant) {
    const assistNorm = normalizeText(lastAssistant.content);
    const matches = [];
    for (const p of products) {
      const idx = assistNorm.indexOf(p.nameNorm);
      if (idx !== -1) {
        matches.push({ product: p, idx });
      }
    }
    matches.sort((a, b) => a.idx - b.idx);
    for (const m of matches) {
      lastMentionedProducts.push(m.product);
    }
  }

  return { inheritedCategories, inheritedSubType, inheritedUseCases, lastMentionedProducts };
}

function analyzeQuery(message, products, history = []) {
  const norm = normalizeText(message);
  const budget = extractBudget(norm);
  let categories = detectCategories(norm);
  let accessorySubType = detectAccessorySubType(norm);
  let useCases = detectUseCases(norm);
  const intents = detectIntents(norm);

  const historyCtx = extractContextFromHistory(history, products);

  // Nếu câu hỏi hiện tại là câu nối tiếp (chỉ đưa thêm tầm giá, hoặc "rẻ hơn", "mạnh hơn", "còn mẫu nào khác")
  const isRefinementFollowUp =
    categories.length === 0 &&
    !intents.greeting &&
    !intents.storePolicy &&
    !intents.thanks &&
    (budget !== null || intents.cheapest || intents.mostExpensive || /\bmau khac\b|\bcon nao khac\b|\bthem\b|\bkhac khong\b/.test(norm));

  if (isRefinementFollowUp && historyCtx.inheritedCategories.length > 0) {
    categories = historyCtx.inheritedCategories;
    if (!accessorySubType && historyCtx.inheritedSubType) {
      accessorySubType = historyCtx.inheritedSubType;
    }
    if (!useCases.gaming && !useCases.office && !useCases.creator && historyCtx.inheritedUseCases) {
      useCases = historyCtx.inheritedUseCases;
    }
  }

  const uniqueBrands = Array.from(new Set(products.map(p => p.brand).filter(Boolean)));
  const brands = uniqueBrands.filter(brand => {
    const bNorm = normalizeText(brand);
    return bNorm !== 'techgear' && bNorm.length >= 2 && new RegExp(`\\b${bNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(norm);
  });

  const explicitProducts = findExplicitlyMentionedProducts(norm, products);

  return {
    norm,
    budget,
    categories,
    accessorySubType,
    useCases,
    brands,
    intents,
    explicitProducts,
    historyCtx
  };
}

function matchesAccessorySubType(product, subType) {
  if (!subType || product.category !== 'phu-kien') return true;
  if (subType === 'mouse') return /chuot|mouse/i.test(product.nameNorm);
  if (subType === 'keyboard') return /ban phim|phim|keyboard/i.test(product.nameNorm);
  return true;
}

function scoreProduct(product, queryInfo) {
  const { norm, budget, categories, accessorySubType, useCases, brands, intents } = queryInfo;
  let score = 0;

  if (product.stock > 0) score += 6;
  else score -= 18;

  if (categories.length > 0) {
    if (categories.includes(product.category)) {
      score += 32;
      if (product.category === 'phu-kien' && accessorySubType) {
        if (matchesAccessorySubType(product, accessorySubType)) score += 26;
        else score -= 45;
      }
    } else {
      score -= 38;
    }
  }

  if (brands.length > 0) {
    if (brands.some(b => normalizeText(b) === product.brandNorm)) score += 22;
    else score -= 6;
  }

  // Khớp từ khóa trên cả tên, SKU, thông số (specs) và mô tả
  const tokens = extractMeaningfulTokens(norm);
  for (const token of tokens) {
    if (product.nameNorm.includes(token)) {
      const isModelCode = /[a-z]/.test(token) && /\d/.test(token);
      score += isModelCode ? 20 : 9;
    } else if (product.searchBlob.includes(token)) {
      score += 5;
    }
  }

  // Khớp nhu cầu sử dụng
  if (useCases.gaming) {
    if (['laptop-gaming', 'pc-gaming', 'vga'].includes(product.category)) score += 14;
    if (product.category === 'man-hinh' && /144hz|165hz|180hz|240hz|gaming/i.test(product.searchBlob)) score += 14;
    if (product.category === 'phu-kien' && /gaming|superlight|viper|razer|co\b/i.test(product.searchBlob)) score += 8;
  }
  if (useCases.office) {
    if (['laptop-van-phong', 'pc-van-phong'].includes(product.category)) score += 14;
    if (product.category === 'man-hinh' && /ultrasharp|van phong|ips|usb-c/i.test(product.searchBlob)) score += 12;
  }
  if (useCases.creator) {
    if (['laptop-gaming', 'pc-gaming', 'vga', 'cpu', 'ram', 'ssd'].includes(product.category)) score += 10;
    if (product.brandNorm === 'apple' || /ultrasharp|oled|100% srgb|32gb/i.test(product.searchBlob)) score += 12;
  }

  // Khớp ngân sách
  if (budget) {
    const withinMin = budget.min === null || product.price >= budget.min;
    const withinMax = budget.max === null || product.price <= budget.max;
    if (withinMin && withinMax) {
      score += 26;
    } else if (budget.max !== null && product.price > budget.max) {
      const overRatio = (product.price - budget.max) / budget.max;
      score -= overRatio <= 0.12 ? 6 : 30;
    } else if (budget.min !== null && product.price < budget.min) {
      const underRatio = (budget.min - product.price) / budget.min;
      score -= underRatio <= 0.15 ? 4 : 18;
    }
    if (budget.target) {
      const diffRatio = Math.abs(product.price - budget.target) / Math.max(budget.target, 1);
      score += Math.max(0, Math.round(12 - diffRatio * 12));
    }
  }

  if (intents.discount && product.discountPercent > 0) score += 16 + Math.min(product.discountPercent, 25);
  if (intents.bestSeller && product.bestSeller) score += 18;
  if (product.featured) score += 2;
  if (product.bestSeller) score += 2;

  return score;
}

function selectRecommendations(products, queryInfo, currentProduct) {
  const { intents, categories, accessorySubType, budget } = queryInfo;

  // Lọc ứng viên cứng theo danh mục / loại phụ kiện nếu người dùng chỉ rõ
  let pool = products;
  if (categories.length > 0) {
    const catPool = products.filter(
      p => categories.includes(p.category) && matchesAccessorySubType(p, accessorySubType)
    );
    if (catPool.length > 0) pool = catPool;
  }

  // Xử lý sắp xếp đặc biệt cho "rẻ nhất" / "mạnh nhất / đắt nhất" / "giảm giá mạnh nhất"
  if (intents.cheapest && !budget) {
    return pool
      .filter(p => p.stock > 0)
      .sort((a, b) => a.price - b.price)
      .slice(0, 3);
  }
  if (intents.mostExpensive && !budget) {
    return pool
      .filter(p => p.stock > 0)
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
  }
  if (intents.discount && !budget) {
    const discounted = pool
      .filter(p => p.stock > 0 && p.discountPercent > 0)
      .sort((a, b) => b.discountPercent - a.discountPercent || a.price - b.price);
    if (discounted.length > 0) return discounted.slice(0, 3);
  }

  const ranked = pool
    .map(p => ({ product: p, score: scoreProduct(p, queryInfo) }))
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price);

  let matched = ranked.filter(item => item.score >= 14).slice(0, 3).map(item => item.product);

  if (matched.length === 0 && currentProduct && intents.followUpRef) {
    matched = [currentProduct];
  }

  return matched;
}

function summarizeSpecs(product, limit = 4) {
  const entries = Object.entries(product.specs || {}).slice(0, limit);
  if (entries.length === 0) return '';
  return entries.map(([k, v]) => `${k}: ${v}`).join(' | ');
}

function resolveReferencedProduct(queryInfo, currentProduct) {
  const { norm, explicitProducts, historyCtx } = queryInfo;

  // 1. Tham chiếu theo số thứ tự từ gợi ý trước ("con đầu tiên", "mẫu số 2", "con thứ 3")
  const prev = historyCtx.lastMentionedProducts || [];
  if (prev.length > 0) {
    if (/\bcon dau\b|\bmau dau\b|\bthu nhat\b|\bso 1\b|\b#1\b/.test(norm) && prev[0]) return prev[0];
    if (/\bthu hai\b|\bso 2\b|\b#2\b/.test(norm) && prev[1]) return prev[1];
    if (/\bthu ba\b|\bso 3\b|\b#3\b/.test(norm) && prev[2]) return prev[2];
  }

  // 2. Sản phẩm đang xem trên trang product-detail.html
  if (currentProduct && /\bsan pham nay\b|\bmay nay\b|\bcau hinh nay\b|\bcon nay\b|\bmau nay\b|\bphu hop khong\b|\bchoi duoc\b/.test(norm)) {
    return currentProduct;
  }

  // 3. Sản phẩm nhắc trực tiếp bằng tên/model
  if (explicitProducts.length > 0) {
    return explicitProducts[0];
  }

  // 4. Nếu vừa hỏi về 1 sản phẩm ở lượt trước và nay hỏi "giá bao nhiêu / còn hàng không"
  if (prev.length === 1 && /\bcon do\b|\bno\b|\bmau do\b/.test(norm)) {
    return prev[0];
  }

  return null;
}

function buildDirectProductAnswer(product, queryInfo) {
  const { intents } = queryInfo;
  const stockLine = product.stock > 0
    ? `✅ **Tình trạng:** Đang còn **${product.stock} sản phẩm** sẵn hàng tại TechGear.`
    : '⚠️ **Tình trạng:** Hiện đang **tạm hết hàng**.';

  const priceLine = product.originalPrice && product.originalPrice > product.price
    ? `💰 **Giá bán:** **${formatVND(product.price)}** _(giá gốc ${formatVND(product.originalPrice)}, giảm ${product.discountPercent}%)_`
    : `💰 **Giá bán:** **${formatVND(product.price)}**`;

  if (intents.askPrice && !intents.askSpecs) {
    return {
      reply: [
        `Thông tin giá bán của **${product.name}**:`,
        priceLine,
        stockLine,
        summarizeSpecs(product, 3) ? `• **Điểm nổi bật:** ${summarizeSpecs(product, 3)}` : ''
      ].filter(Boolean).join('\n'),
      recommendations: [toRecommendationCard(product)],
      suggestions: [
        `Thông số chi tiết ${product.name}`,
        `Còn mẫu ${product.categoryName.toLowerCase()} nào rẻ hơn không?`,
        'Chính sách bảo hành & thanh toán'
      ]
    };
  }

  if (intents.askStock && !intents.askSpecs) {
    return {
      reply: [
        `Kiểm tra tồn kho **${product.name}**:`,
        stockLine,
        priceLine,
        'Bạn có thể bấm vào thẻ sản phẩm bên dưới để đặt hàng ngay (hỗ trợ COD & VNPAY).'
      ].join('\n'),
      recommendations: [toRecommendationCard(product)],
      suggestions: [
        `Thông số chi tiết ${product.name}`,
        'Giao hàng mất bao lâu?'
      ]
    };
  }

  // Chi tiết / đánh giá cấu hình
  const specsList = Object.entries(product.specs || {})
    .map(([k, v]) => `- **${k}:** ${v}`)
    .join('\n');

  let usageNote = '';
  if (product.category === 'laptop-gaming' || product.category === 'pc-gaming') {
    usageNote = 'Cấu hình này xử lý mượt game eSports (Valorant, CS2, LOL) lẫn game AAA ở FHD/2K, đồng thời đáp ứng tốt dựng video, đồ họa 3D và lập trình.';
  } else if (product.category === 'laptop-van-phong' || product.category === 'pc-van-phong') {
    usageNote = 'Tối ưu cho văn phòng, học tập, lập trình, họp online và đa nhiệm nhiều tab mượt mà.';
  } else if (product.category === 'vga') {
    usageNote = 'Lưu ý kiểm tra công suất nguồn (PSU) khuyến nghị và chiều dài khe lắp trong vỏ case trước khi gắn.';
  } else if (product.category === 'cpu') {
    usageNote = 'Lưu ý chọn mainboard đúng socket và bộ tản nhiệt tương xứng để CPU giữ xung cao ổn định.';
  } else if (product.category === 'man-hinh') {
    usageNote = 'Phù hợp nâng cấp trải nghiệm hiển thị sắc nét, hạn chế mỏi mắt khi làm việc hoặc chơi game lâu.';
  }

  return {
    reply: [
      `Chi tiết về **${product.name}**:`,
      priceLine,
      stockLine,
      specsList ? `\n**Thông số kỹ thuật:**\n${specsList}` : '',
      usageNote ? `\n**Đánh giá nhanh:** ${usageNote}` : ''
    ].filter(Boolean).join('\n'),
    recommendations: [toRecommendationCard(product)],
    suggestions: [
      `So sánh ${product.name} với mẫu cùng tầm giá`,
      `Sản phẩm ${product.categoryName.toLowerCase()} bán chạy nhất`
    ]
  };
}

function buildDynamicComparison(p1, p2) {
  const diff = Math.abs(p1.price - p2.price);
  const cheaper = p1.price <= p2.price ? p1 : p2;
  const pricier = p1.price <= p2.price ? p2 : p1;

  const specKeys = Array.from(new Set([
    ...Object.keys(p1.specs || {}),
    ...Object.keys(p2.specs || {})
  ])).slice(0, 5);

  const specLines = specKeys.map(k => {
    const v1 = (p1.specs && p1.specs[k]) ? p1.specs[k] : '—';
    const v2 = (p2.specs && p2.specs[k]) ? p2.specs[k] : '—';
    return `- **${k}:** ${p1.name} (${v1}) **vs** ${p2.name} (${v2})`;
  });

  const verdict = diff > 0
    ? `**Nhận xét:** **${cheaper.name}** tiết kiệm hơn **${formatVND(diff)}**; nếu ưu tiên hiệu năng/trang bị cao hơn và ngân sách thoải mái thì chọn **${pricier.name}**.`
    : '**Nhận xét:** Hai mẫu có mức giá tương đương, bạn hãy chọn theo thiết kế và thông số ưu tiên ở bảng trên.';

  return {
    reply: [
      `So sánh **${p1.name}** và **${p2.name}**:`,
      `- **Giá bán:** ${formatVND(p1.price)} (${p1.stock > 0 ? `còn ${p1.stock}` : 'hết hàng'}) **vs** ${formatVND(p2.price)} (${p2.stock > 0 ? `còn ${p2.stock}` : 'hết hàng'})`,
      ...specLines,
      `\n${verdict}`
    ].join('\n'),
    recommendations: [toRecommendationCard(p1), toRecommendationCard(p2)],
    suggestions: [
      `Thông số chi tiết ${p1.name}`,
      `Thông số chi tiết ${p2.name}`
    ]
  };
}

function buildComparisonReply(queryInfo, products, recommendations) {
  const { norm, explicitProducts, historyCtx } = queryInfo;

  // 1. Nếu người dùng hỏi nối tiếp "so sánh con số 1 và số 2" / "so sánh 2 mẫu trên"
  const prev = (historyCtx && historyCtx.lastMentionedProducts) ? historyCtx.lastMentionedProducts : [];
  if (prev.length >= 2 && /\bso 1\b|\bso 2\b|\b2 con\b|\b2 mau\b|\b2 san pham\b|\bcon dau\b/.test(norm)) {
    const idx1 = /\bso 2\b/.test(norm) && /\bso 3\b/.test(norm) && prev[2] ? 1 : 0;
    const idx2 = /\bso 3\b/.test(norm) && prev[2] ? 2 : 1;
    return buildDynamicComparison(prev[idx1], prev[idx2]);
  }

  // 2. Các cặp so sánh chuyên sâu phổ biến
  if ((norm.includes('14900k') || norm.includes('intel')) && (norm.includes('7800x3d') || norm.includes('amd') || norm.includes('ryzen'))) {
    const i9 = products.find(p => p.name.includes('14900K'));
    const r7 = products.find(p => p.name.includes('7800X3D'));
    const cards = [r7, i9].filter(Boolean);
    return {
      reply: [
        'So sánh nhanh **Intel Core i9-14900K** và **AMD Ryzen 7 7800X3D**:',
        `- **AMD Ryzen 7 7800X3D** (${r7 ? formatVND(r7.price) : 'tối ưu game'}): Có 96MB 3D V-Cache, cực mạnh cho chơi game FPS/AAA, mát và tiết kiệm điện hơn (120W TDP, socket AM5 dễ nâng cấp).`,
        `- **Intel Core i9-14900K** (${i9 ? formatVND(i9.price) : 'đa nhiệm mạnh'}): 24 nhân 32 luồng (LGA1700), vượt trội khi render video, nén file, chạy máy ảo và đa nhiệm nặng; cần tản nhiệt nước AIO tốt.`,
        '**Kết luận:** Chuyên **gaming thuần** → chọn **Ryzen 7 7800X3D**. Cần **làm việc nặng + render + đa nhiệm** → chọn **Core i9-14900K**.'
      ].join('\n'),
      recommendations: cards.map(toRecommendationCard)
    };
  }

  if ((norm.includes('165hz') || norm.includes('ultragear')) && (norm.includes('120hz') || norm.includes('ultrasharp') || norm.includes('do hoa') || norm.includes('van phong'))) {
    const lg = products.find(p => p.name.includes('UltraGear'));
    const dell = products.find(p => p.name.includes('UltraSharp'));
    return {
      reply: [
        'So sánh màn hình **Gaming (LG UltraGear 27" 2K 165Hz)** vs **Đồ họa/Văn phòng (Dell UltraSharp 24" FHD 120Hz)**:',
        `- **LG UltraGear 27GR75Q-B** (${lg ? formatVND(lg.price) : ''}): Màn 27" 2K QHD sắc nét, 165Hz 1ms mượt mà khi bắn FPS/chơi game tốc độ cao.`,
        `- **Dell UltraSharp U2424H** (${dell ? formatVND(dell.price) : ''}): Chuẩn màu 100% sRGB / Delta E < 2, chân đế xoay dọc 90°, có hub USB-C rất tiện cho dân thiết kế, code và văn phòng.`,
        '**Kết luận:** Chơi game giải trí → chọn **LG UltraGear**. Làm việc, thiết kế, đọc chữ nhiều → chọn **Dell UltraSharp**.'
      ].join('\n'),
      recommendations: [lg, dell].filter(Boolean).map(toRecommendationCard)
    };
  }

  // 3. Nếu người dùng nhắc trực tiếp 2 sản phẩm cụ thể trong cửa hàng -> so sánh động bằng dữ liệu thật
  if (explicitProducts.length >= 2) {
    return buildDynamicComparison(explicitProducts[0], explicitProducts[1]);
  }

  if (norm.includes('4070') || norm.includes('4060') || norm.includes('4080')) {
    const vgas = products.filter(p => p.category === 'vga' || /4060|4070|4080/i.test(p.name)).slice(0, 3);
    return {
      reply: [
        'So sánh các dòng GPU **RTX 4060 / 4060 Ti / 4070 Super / 4080 Super**:',
        '- **RTX 4060 / 4060 Ti (8GB):** Tối ưu cho màn hình **Full HD (1080p)** và eSports/AAA mức High + DLSS 3.',
        '- **RTX 4070 / 4070 Super (12GB):** Điểm ngọt cho màn hình **2K QHD**, chơi max setting rất mượt và làm đồ họa 3D/AI tốt.',
        '- **RTX 4080 Super (16GB):** Dành cho **4K Gaming**, ray tracing nặng và render/AI chuyên sâu (cần nguồn từ 850W).'
      ].join('\n'),
      recommendations: vgas.map(toRecommendationCard)
    };
  }

  if (norm.includes('macbook') || norm.includes('macos') || norm.includes('windows')) {
    const laptops = products.filter(p => p.category === 'laptop-van-phong' || p.category === 'laptop-gaming').slice(0, 3);
    return {
      reply: [
        'Nên chọn **MacBook (macOS)** hay **Laptop Windows**?',
        '- **MacBook Air M2:** Pin rất trâu, nhẹ, màn Retina đẹp, cực hợp lập trình web/mobile, văn phòng và thiết kế nhẹ (không hợp chơi game Windows).',
        '- **Laptop Windows (Dell / ASUS / Lenovo / Acer):** Đa dạng tầm giá, tương thích 100% phần mềm kế toán/kỹ thuật, dễ nâng cấp RAM/SSD và chơi game tốt.'
      ].join('\n'),
      recommendations: laptops.map(toRecommendationCard)
    };
  }

  if (recommendations.length >= 2) {
    return buildDynamicComparison(recommendations[0], recommendations[1]);
  }

  return null;
}

function buildStorePolicyReply(norm) {
  if (/\bbao hanh\b|\bdoi tra\b/.test(norm)) {
    return {
      reply: [
        '**Chính sách bảo hành & đổi trả tại TechGear:**',
        '- **Bảo hành chính hãng:** 12–36 tháng cho Laptop/PC/Màn hình và lên đến 60 tháng cho RAM/SSD/PSU tùy hãng.',
        '- **Đổi mới 1-1:** Hỗ trợ đổi mới trong 7 ngày đầu nếu có lỗi phần cứng từ nhà sản xuất.',
        '- **Hotline bảo hành:** **1800 6868** (miễn phí cước gọi).'
      ].join('\n'),
      recommendations: []
    };
  }

  if (/\bthanh toan\b|\bvnpay\b|\bcod\b|\btra gop\b/.test(norm)) {
    return {
      reply: [
        '**Phương thức thanh toán tại TechGear:**',
        '- **Thanh toán khi nhận hàng (COD):** Kiểm tra hàng rồi thanh toán tiền mặt trực tiếp cho shipper.',
        '- **Thanh toán trực tuyến VNPAY:** Hỗ trợ thẻ ATM nội địa, QR ngân hàng và thẻ quốc tế, xác nhận đơn tức thì.',
        '- **Mua trực tiếp / Chuyển khoản ngân hàng:** Hỗ trợ đầy đủ hóa đơn VAT.'
      ].join('\n'),
      recommendations: []
    };
  }

  if (/\bgiao hang\b|\bvan chuyen\b|\bhuy don\b|\btra cuu don\b/.test(norm)) {
    return {
      reply: [
        '**Giao hàng & Quản lý đơn hàng tại TechGear:**',
        '- **Thời gian giao hàng:** Nội thành giao nhanh trong 2–4 giờ; toàn quốc từ 2–4 ngày làm việc.',
        '- **Tra cứu & Hủy đơn:** Bạn vào mục **Đơn hàng của tôi** trên thanh menu (hoặc nhập mã đơn nếu mua không cần đăng nhập). Đơn ở trạng thái *Chờ xác nhận* có thể hủy trực tiếp ngay trên web.'
      ].join('\n'),
      recommendations: []
    };
  }

  if (/\bquen mat khau\b/.test(norm)) {
    return {
      reply: 'Để đặt lại mật khẩu, bạn vào trang **Đăng nhập** → bấm **"Quên mật khẩu?"**, nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu (hiệu lực 15 phút) hoặc mã OTP qua email nhé!',
      recommendations: []
    };
  }

  return {
    reply: [
      '**Thông tin hỗ trợ & mua hàng tại TechGear:**',
      '- **Bảo hành chính hãng:** 12–60 tháng tùy sản phẩm, đổi mới 1-1 theo chính sách hãng.',
      '- **Thanh toán:** Hỗ trợ tiền mặt khi nhận hàng (**COD**) hoặc thanh toán trực tuyến qua cổng **VNPAY**.',
      '- **Giao hàng & Tra cứu:** Giao nhanh nội thành và toàn quốc; theo dõi tại mục **Đơn hàng của tôi**.',
      '- **Hotline tư vấn miễn phí:** **1800 6868**.'
    ].join('\n'),
    recommendations: []
  };
}

function buildHardwareAdviceReply(norm, products, recommendations) {
  if (/\bram\b/.test(norm) && !/\blaptop\b|\bpc\b|\bmay bo\b/.test(norm)) {
    const ramProds = products.filter(p => p.category === 'ram' && p.stock > 0);
    return {
      reply: [
        '**Tư vấn chọn RAM máy tính:**',
        '- **8GB:** Chỉ đủ lướt web, văn phòng nhẹ; dễ giật lag khi mở nhiều tab.',
        '- **16GB (Khuyên dùng tối thiểu):** Đáp ứng tốt học tập, văn phòng, code và hầu hết game hiện nay.',
        '- **32GB:** Lý tưởng cho game AAA nặng, dựng video 4K, chạy Docker/máy ảo hoặc đồ họa chuyên sâu.',
        '- Lưu ý kiểm tra mainboard dùng **DDR4 hay DDR5** và nên gắn **2 thanh (Dual Channel)** để tối ưu hiệu năng.'
      ].join('\n'),
      recommendations: ramProds.slice(0, 3).map(toRecommendationCard)
    };
  }

  if (/\bssd\b|\bo cung\b|\bnvme\b/.test(norm) && !/\blaptop\b|\bpc\b|\bmay bo\b/.test(norm)) {
    const ssdProds = products.filter(p => p.category === 'ssd' && p.stock > 0);
    return {
      reply: [
        '**Tư vấn chọn ổ cứng SSD:**',
        '- Ưu tiên **SSD M.2 NVMe PCIe Gen 4.0** (tốc độ đọc 5.000–7.450 MB/s), mở Windows và load game chỉ trong vài giây.',
        '- **512GB** phù hợp nhu cầu cơ bản; nếu cài nhiều game AAA hoặc lưu video/project nên chọn **1TB – 2TB**.'
      ].join('\n'),
      recommendations: ssdProds.slice(0, 3).map(toRecommendationCard)
    };
  }

  if (/\bnguon\b|\bpsu\b|\btan nhiet\b|\bsocket\b|\btuong thich\b|\bnghen co chai\b|\bbottleneck\b/.test(norm)) {
    return {
      reply: [
        '**Lưu ý quan trọng về tương thích linh kiện PC:**',
        '- **Socket CPU & Mainboard:** Intel Gen 12/13/14 dùng **LGA 1700** (H610/B760/Z790); AMD Ryzen 7000 series dùng **AM5** (B650/X670) và chỉ chạy RAM DDR5.',
        '- **Nguồn (PSU):** Chọn công suất thực chuẩn **80 Plus Bronze/Gold**: RTX 4060/4060 Ti cần **550W–650W**, RTX 4070 Super cần **750W**, RTX 4080 Super cần **850W**.',
        '- **Nghẽn cổ chai (Bottleneck):** Cân bằng CPU và VGA (ví dụ i5/i7 hoặc Ryzen 5/7 đi cùng RTX 4060–4070 Super) và dùng tản nhiệt đủ mát.'
      ].join('\n'),
      recommendations: recommendations.map(toRecommendationCard)
    };
  }

  return null;
}

function buildPcRecommendation(queryInfo, products) {
  const { budget, useCases } = queryInfo;
  const targetCat = useCases.office && !useCases.gaming ? 'pc-van-phong' : 'pc-gaming';
  let pcs = products.filter(p => p.category === targetCat && p.stock > 0);
  if (budget) {
    const inRange = pcs.filter(p =>
      (budget.min === null || p.price >= budget.min) &&
      (budget.max === null || p.price <= budget.max)
    );
    if (inRange.length > 0) pcs = inRange;
    else pcs = [...pcs].sort((a, b) => Math.abs(a.price - (budget.target || budget.max || 25000000)) - Math.abs(b.price - (budget.target || budget.max || 25000000)));
  }
  const topPcs = pcs.slice(0, 3);
  if (topPcs.length === 0) return null;

  const lines = topPcs.map((p, i) =>
    `${i + 1}. **${p.name}** — **${formatVND(p.price)}** (Còn ${p.stock} bộ)\n   • ${summarizeSpecs(p, 3)}`
  );

  return {
    reply: [
      budget
        ? `Gợi ý bộ **PC lắp sẵn tối ưu tương thích** trong tầm ngân sách **${formatVND(budget.target || budget.max || budget.min)}**:`
        : 'Gợi ý các bộ **PC lắp sẵn cân bằng hiệu năng/giá** tại TechGear:',
      '',
      lines.join('\n\n'),
      '',
      'Nếu bạn muốn tự chọn lẻ từng linh kiện (CPU + Mainboard + VGA + RAM + SSD), hãy nói rõ game/phần mềm bạn dùng để mình phối cấu hình chi tiết nhé!'
    ].join('\n'),
    recommendations: topPcs.map(toRecommendationCard),
    suggestions: [
      'Tư vấn tương thích CPU, Mainboard & Nguồn',
      'Màn hình 165Hz chơi game',
      'So sánh con số 1 và số 2'
    ]
  };
}

function buildBuiltInResponse({ products, currentProduct, queryInfo }) {
  const { norm, budget, categories, accessorySubType, useCases, intents } = queryInfo;

  // 1. Lời cảm ơn / chào tạm biệt
  if (intents.thanks) {
    return {
      reply: 'Không có gì ạ! Nếu bạn cần tư vấn thêm về cấu hình, giá bán hay so sánh sản phẩm nào tại **TechGear**, cứ nhắn mình bất cứ lúc nào nhé!',
      recommendations: [],
      suggestions: ['Laptop văn phòng tầm 17 triệu', 'PC Gaming bán chạy nhất', 'Sản phẩm đang giảm giá']
    };
  }

  // 2. Chào hỏi / giới thiệu
  if (intents.greeting) {
    const featured = products.filter(p => p.featured && p.stock > 0).slice(0, 3);
    return {
      reply: [
        'Xin chào! Mình là **Trợ lý AI TechGear**, chuyên tư vấn Laptop, PC, Linh kiện và Phụ kiện máy tính.',
        'Bạn có thể hỏi mình trực tiếp như:',
        '- *"Laptop văn phòng tầm 17 triệu"* hoặc *"Chuột gaming dưới 2 triệu"*',
        '- *"RTX 4070 giá bao nhiêu?"* hoặc *"MacBook Air M2 còn hàng không?"*',
        '- *"So sánh Intel i9-14900K và Ryzen 7 7800X3D"*',
        '- *"Sản phẩm nào đang giảm giá?"*',
        'Bạn đang cần tìm thiết bị gì và tầm giá khoảng bao nhiêu?'
      ].join('\n'),
      recommendations: featured.map(toRecommendationCard),
      suggestions: [
        'Laptop văn phòng tầm 17 triệu',
        'Chuột gaming dưới 2 triệu',
        'PC Gaming chơi game nặng',
        'Sản phẩm đang giảm giá'
      ]
    };
  }

  // 3. Chính sách bảo hành / thanh toán / giao hàng / quên mật khẩu
  if (intents.storePolicy && queryInfo.explicitProducts.length === 0) {
    return buildStorePolicyReply(norm);
  }

  // 4. Hỏi trực tiếp về 1 sản phẩm cụ thể (giá, tồn kho, thông số, đánh giá, hoặc "con số 1/2/3")
  const referencedProduct = resolveReferencedProduct(queryInfo, currentProduct);
  if (referencedProduct && !intents.comparison && (intents.askPrice || intents.askStock || intents.askSpecs || intents.followUpRef || queryInfo.explicitProducts.length === 1)) {
    return buildDirectProductAnswer(referencedProduct, queryInfo);
  }

  const recommendations = selectRecommendations(products, queryInfo, currentProduct);

  // 5. So sánh sản phẩm (động theo 2 mẫu bất kỳ hoặc các cặp phổ biến)
  if (intents.comparison) {
    const comparison = buildComparisonReply(queryInfo, products, recommendations);
    if (comparison) return comparison;
  }

  // 6. Tư vấn Build PC theo ngân sách
  if (intents.buildPc) {
    const pcPlan = buildPcRecommendation(queryInfo, products);
    if (pcPlan) return pcPlan;
  }

  // 7. Tư vấn kiến thức phần cứng (RAM, SSD, PSU, Socket, Bottleneck)
  const hardwareAdvice = buildHardwareAdviceReply(norm, products, recommendations);
  if (hardwareAdvice) return hardwareAdvice;

  // 8. Gợi ý sản phẩm theo ngân sách / danh mục / nhu cầu / rẻ nhất / mạnh nhất / giảm giá / bán chạy
  if (recommendations.length > 0) {
    const introParts = [];
    if (accessorySubType === 'mouse') introParts.push('**chuột máy tính**');
    else if (accessorySubType === 'keyboard') introParts.push('**bàn phím**');

    if (intents.cheapest && !budget) introParts.push('có **mức giá tốt nhất**');
    else if (intents.mostExpensive && !budget) introParts.push('**cấu hình cao cấp nhất**');
    else if (intents.discount) introParts.push('**đang giảm giá nổi bật**');
    else if (intents.bestSeller) introParts.push('**bán chạy nhất**');

    if (budget && budget.min && budget.max && !budget.isApprox) {
      introParts.push(`trong tầm giá **${formatVND(budget.min)} – ${formatVND(budget.max)}**`);
    } else if (budget && budget.max && !budget.isApprox) {
      introParts.push(`dưới **${formatVND(budget.max)}**`);
    } else if (budget && budget.min && !budget.isApprox) {
      introParts.push(`từ **${formatVND(budget.min)}** trở lên`);
    } else if (budget && budget.target) {
      introParts.push(`tầm **${formatVND(budget.target)}**`);
    }

    if (useCases.gaming) introParts.push('phục vụ **chơi game**');
    else if (useCases.creator) introParts.push('cho **đồ họa / lập trình**');
    else if (useCases.office) introParts.push('cho **văn phòng / học tập**');

    const header = introParts.length > 0
      ? `Dựa trên yêu cầu ${introParts.join(' ')}, TechGear gợi ý cho bạn:`
      : 'Mình tìm thấy các sản phẩm phù hợp nhất tại **TechGear**:';

    const lines = recommendations.map((p, i) => {
      const specs = summarizeSpecs(p, 3);
      const stockText = p.stock > 0 ? `Còn ${p.stock} sp` : 'Tạm hết hàng';
      const discountTag = p.discountPercent > 0 ? ` (-${p.discountPercent}%)` : '';
      return `${i + 1}. **${p.name}** — **${formatVND(p.price)}**${discountTag} (${stockText})${specs ? `\n   • ${specs}` : ''}`;
    });

    const dynamicSuggestions = recommendations.length >= 2
      ? [
          'So sánh con số 1 và số 2',
          'Thông số chi tiết con số 1',
          'Còn mẫu nào rẻ hơn không?'
        ]
      : [
          `Thông số chi tiết ${recommendations[0].name}`,
          'Chính sách bảo hành & giao hàng'
        ];

    return {
      reply: `${header}\n\n${lines.join('\n\n')}\n\nBạn có thể bấm vào thẻ bên dưới để xem chi tiết, hoặc nhắn *"so sánh con số 1 và số 2"* / *"mẫu nào rẻ hơn?"* để mình lọc tiếp nhé!`,
      recommendations: recommendations.map(toRecommendationCard),
      suggestions: dynamicSuggestions
    };
  }

  // 9. Không khớp chính xác ngân sách/danh mục -> gợi ý gần nhất
  if (budget || categories.length > 0) {
    const alternatives = products
      .filter(p => p.stock > 0 && (categories.length === 0 || categories.includes(p.category)) && matchesAccessorySubType(p, accessorySubType))
      .sort((a, b) => {
        if (budget && budget.target) {
          return Math.abs(a.price - budget.target) - Math.abs(b.price - budget.target);
        }
        return a.price - b.price;
      })
      .slice(0, 3);

    return {
      reply: [
        'Hiện tại cửa hàng chưa có sản phẩm khớp chính xác tuyệt đối với mức giá/tiêu chí bạn vừa nêu.',
        alternatives.length > 0
          ? 'Bạn có thể tham khảo các lựa chọn gần nhất đang sẵn hàng bên dưới:'
          : 'Bạn cho mình biết thêm **loại sản phẩm** (Laptop, PC, VGA, Màn hình, Chuột, Bàn phím) và **tầm giá dự kiến** để mình tìm chính xác hơn nhé!'
      ].join('\n'),
      recommendations: alternatives.map(toRecommendationCard)
    };
  }

  const fallbackProducts = products.filter(p => p.stock > 0 && p.featured).slice(0, 3);
  return {
    reply: [
      'Mình chưa nắm rõ sản phẩm bạn đang tìm. Bạn có thể hỏi cụ thể hơn như:',
      '- *"Laptop sinh viên dưới 20 triệu"*',
      '- *"Bàn phím cơ tầm 1tr5"* hoặc *"Chuột không dây Logitech"*',
      '- *"Màn hình 2K 165Hz giá bao nhiêu?"*'
    ].join('\n'),
    recommendations: fallbackProducts.map(toRecommendationCard),
    suggestions: [
      'Laptop sinh viên dưới 20 triệu',
      'Bàn phím cơ dưới 2 triệu',
      'Chuột gaming không dây',
      'Sản phẩm đang giảm giá'
    ]
  };
}

async function tryGeminiReply({ message, history, products, currentProduct, recommendations, queryInfo }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  // Chỉ gửi top 20 sản phẩm liên quan nhất để giảm độ trễ và giúp LLM trả lời trúng đích hơn
  const topRelevant = [...products]
    .map(p => ({ p, score: scoreProduct(p, queryInfo) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)
    .map(item => ({
      id: item.p.id,
      sku: item.p.sku,
      name: item.p.name,
      brand: item.p.brand,
      category: item.p.categoryName,
      priceVND: item.p.price,
      discountPercent: item.p.discountPercent,
      stock: item.p.stock,
      specs: item.p.specs
    }));

  const systemInstruction = [
    'Bạn là Trợ lý AI tư vấn máy tính và linh kiện của cửa hàng TechGear.',
    'Nguyên tắc bắt buộc:',
    '1. Trả lời TRỰC TIẾP đúng trọng tâm câu hỏi của khách bằng tiếng Việt tự nhiên, rõ ràng, súc tích.',
    '2. Khi nhắc sản phẩm đang bán, CHỈ dùng đúng tên, giá (VND), tồn kho và thông số từ danh sách JSON dưới đây; tuyệt đối không bịa đặt sản phẩm hoặc giá.',
    '3. Nếu khách hỏi giá/tồn kho/thông số 1 mẫu cụ thể, trả lời thẳng mẫu đó trước.',
    '4. Nếu khách hỏi so sánh 2 mẫu, lập so sánh trực tiếp giá + thông số + kết luận nên chọn mẫu nào theo nhu cầu.',
    currentProduct ? `Khách đang xem trang sản phẩm: ${JSON.stringify({ id: currentProduct.id, name: currentProduct.name, priceVND: currentProduct.price, stock: currentProduct.stock, specs: currentProduct.specs })}` : '',
    `Sản phẩm liên quan tại TechGear (${topRelevant.length}/${products.length} mẫu): ${JSON.stringify(topRelevant)}`
  ].filter(Boolean).join('\n');

  const safeHistory = Array.isArray(history)
    ? history.slice(-6).map(item => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(item.content || '').slice(0, 1000) }]
      }))
    : [];

  const contents = [
    ...safeHistory,
    { role: 'user', parts: [{ text: message }] }
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: { temperature: 0.3, maxOutputTokens: 700 }
        }),
        signal: controller.signal
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return {
      reply: text.trim(),
      recommendations: recommendations.map(toRecommendationCard)
    };
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function resolveProductByRef(products, productRef) {
  if (!productRef) return null;
  const refStr = String(productRef).trim();
  if (!refStr) return null;

  const byIdOrSku = products.find(p => String(p.id) === refStr || String(p.sku) === refStr);
  if (byIdOrSku) return byIdOrSku;

  if (refStr.startsWith('prod-')) {
    const idx = parseInt(refStr.replace('prod-', ''), 10) - 1;
    const sortedById = [...products].sort((a, b) => a.id - b.id);
    if (idx >= 0 && idx < sortedById.length) {
      return sortedById[idx];
    }
  }
  return null;
}

/**
 * Handle AI computer consultation chat messages
 */
async function askAssistant(req, res, next) {
  try {
    const rawMessage = req.body && req.body.message;
    const message = String(rawMessage || '').trim();
    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập câu hỏi về máy tính hoặc sản phẩm bạn cần tư vấn.'
      });
    }
    if (message.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung câu hỏi quá dài (tối đa 1000 ký tự).'
      });
    }

    const rows = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ORDER BY p.is_featured DESC, p.is_bestseller DESC, p.id ASC
    `);
    const products = rows.map(parseProductRow);

    const currentProduct = resolveProductByRef(products, req.body.productId);
    const history = Array.isArray(req.body.history) ? req.body.history : [];

    const queryInfo = analyzeQuery(message, products, history);
    const matchedRecommendations = selectRecommendations(products, queryInfo, currentProduct);

    const llmResult = await tryGeminiReply({
      message,
      history,
      products,
      currentProduct,
      recommendations: matchedRecommendations,
      queryInfo
    });

    const result = llmResult || buildBuiltInResponse({
      message,
      products,
      currentProduct,
      queryInfo
    });

    res.json({
      success: true,
      mode: llmResult ? 'llm' : 'catalog-assistant',
      reply: result.reply,
      recommendations: result.recommendations || [],
      suggestions: Array.isArray(result.suggestions) ? result.suggestions : []
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  askAssistant
};
