/**
 * TechGear - Sample Data & Initial Seeds
 * High-quality computer products, categories, sample users, and initial orders.
 */

const INITIAL_CATEGORIES = [
  { id: 'laptop-van-phong', name: 'Laptop Văn Phòng', icon: 'laptop' },
  { id: 'laptop-gaming', name: 'Laptop Gaming', icon: 'gamepad-2' },
  { id: 'pc-gaming', name: 'PC Gaming', icon: 'cpu' },
  { id: 'pc-van-phong', name: 'PC Văn Phòng', icon: 'monitor' },
  { id: 'cpu', name: 'CPU - Bộ Vi Xử Lý', icon: 'microchip' },
  { id: 'mainboard', name: 'Mainboard - Bo Mạch Chủ', icon: 'cpu' },
  { id: 'vga', name: 'Card Đồ Họa (VGA)', icon: 'circuit-board' },
  { id: 'ram', name: 'Bộ Nhớ RAM', icon: 'memory-stick' },
  { id: 'ssd', name: 'Ổ Cứng SSD / HDD', icon: 'hard-drive' },
  { id: 'man-hinh', name: 'Màn Hình Máy Tính', icon: 'tv' },
  { id: 'phu-kien', name: 'Bàn Phím, Chuột & Phụ Kiện', icon: 'mouse' }
];

/* ==========================================================================
   TechGear Product SVG Visual Studio (12 loại x 5-6 hình dáng + 10 bảng màu)
   ========================================================================== */
function escXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;'
  }[ch]));
}

const PRODUCT_PALETTES = [
  { primary: '#2563EB', light: '#60A5FA', dark: '#1E3A8A', tint: '#DBEAFE', bg: '#EFF6FF', accent: '#38BDF8' }, // Royal Blue
  { primary: '#DC2626', light: '#F87171', dark: '#7F1D1D', tint: '#FEE2E2', bg: '#FEF2F2', accent: '#FB7185' }, // ROG Crimson
  { primary: '#059669', light: '#34D399', dark: '#064E3B', tint: '#D1FAE5', bg: '#ECFDF5', accent: '#10B981' }, // Emerald Razer
  { primary: '#475569', light: '#94A3B8', dark: '#1E293B', tint: '#E2E8F0', bg: '#F8FAFC', accent: '#64748B' }, // Titanium Silver
  { primary: '#0284C7', light: '#38BDF8', dark: '#0C4A6E', tint: '#E0F2FE', bg: '#F0F9FF', accent: '#7DD3FC' }, // Snow White Ice
  { primary: '#7C3AED', light: '#A78BFA', dark: '#4C1D95', tint: '#EDE9FE', bg: '#F5F3FF', accent: '#C084FC' }, // Sunset Violet
  { primary: '#0891B2', light: '#22D3EE', dark: '#164E63', tint: '#CFFAFE', bg: '#ECFEFF', accent: '#06B6D4' }, // Cyber Cyan
  { primary: '#334155', light: '#64748B', dark: '#0F172A', tint: '#CBD5E1', bg: '#F1F5F9', accent: '#3B82F6' }, // Stealth Gunmetal
  { primary: '#D97706', light: '#FBBF24', dark: '#78350F', tint: '#FEF3C7', bg: '#FFFBEB', accent: '#F59E0B' }, // Amber Gold
  { primary: '#DB2777', light: '#F472B6', dark: '#831843', tint: '#FCE7F3', bg: '#FDF2F8', accent: '#EC4899' }  // Magenta Pro
];

function hashSeed(str) {
  let h = 2166136261;
  const s = String(str || 'techgear');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveVisualGroup(product) {
  const cat = String(product.category || product.category_id || '').toLowerCase();
  const hay = `${product.name || ''} ${product.sku || ''}`.toLowerCase();
  if (cat === 'phu-kien') {
    if (hay.includes('chuột') || hay.includes('mouse')) return 'mouse';
    return 'keyboard';
  }
  if (cat) return cat;
  if (/chuột|mouse|viper|superlight|g502|g304|mx master|basilisk|pulsar|harpe/.test(hay)) return 'mouse';
  if (/bàn phím|keychron|aula|og87|wooting|akko|k70|nuphy|monsgeek/.test(hay)) return 'keyboard';
  if (/rtx|gtx|rx |vga|card màn|radeon/.test(hay)) return 'vga';
  if (/ryzen|core i|core ultra|cpu|x3d|285k|14900|14700|13600|12400|13100/.test(hay)) return 'cpu';
  if (/mainboard|bo mạch|b760|b650|h610|z790|z890/.test(hay)) return 'mainboard';
  if (/ram|ddr4|ddr5|trident|dominator|vengeance|fury|flare|delta|impact/.test(hay)) return 'ram';
  if (/ssd|hdd|nvme|990 pro|sn850|kc3000|870 evo|t7|barracuda/.test(hay)) return 'ssd';
  if (/màn hình|ultragear|ultrasharp|odyssey|pg27|ergo|g244f|smart m8/.test(hay)) return 'man-hinh';
  if (/pc gaming|ultra|striker|titan|apex|aero|terra|north|esport|cyber/.test(hay)) return 'pc-gaming';
  if (/pc văn phòng|optiplex|mac mini|nuc|aio|m70s|silent/.test(hay)) return 'pc-van-phong';
  if (/rog|strix|helios|predator|thin 15|loq|tuf|victus|raider|zephyrus|legion|aorus|nitro|alienware|gaming/.test(hay)) return 'laptop-gaming';
  return 'laptop-van-phong';
}

function drawKeyRows(x, y, w, h, rows, cols, fill, accentFill) {
  let out = '';
  const gapX = 3;
  const gapY = 3;
  const kw = (w - gapX * (cols - 1)) / cols;
  const kh = (h - gapY * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let curW = kw;
      if (r === rows - 1 && c === Math.floor(cols / 2) - 1) {
        curW = kw * 3 + gapX * 2;
      } else if (r === rows - 1 && (c === Math.floor(cols / 2) || c === Math.floor(cols / 2) + 1)) {
        continue;
      }
      const isHighlight = (r === 0 && c === 0) || (r === rows - 2 && c === cols - 1) || (r === 1 && (c === 1 || c === 2));
      const f = (accentFill && isHighlight) ? accentFill : fill;
      out += `<rect x="${(x + c * (kw + gapX)).toFixed(1)}" y="${(y + r * (kh + gapY)).toFixed(1)}" width="${curW.toFixed(1)}" height="${kh.toFixed(1)}" rx="2" fill="${f}"/>`;
    }
  }
  return out;
}

function drawFan(cx, cy, r, pal, blades = 7, glow = true) {
  let bladeSvg = '';
  for (let i = 0; i < blades; i++) {
    const a = (i * 360) / blades;
    bladeSvg += `<path d="M${cx} ${cy} Q${cx + r * 0.45} ${cy - r * 0.55} ${cx + r * 0.78} ${cy - r * 0.1} Q${cx + r * 0.45} ${cy + r * 0.25} ${cx} ${cy} Z" fill="#1E293B" stroke="#334155" stroke-width="0.8" transform="rotate(${a.toFixed(1)} ${cx} ${cy})"/>`;
  }
  return `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="#0F172A" stroke="${glow ? pal.light : '#475569'}" stroke-width="${glow ? 2.5 : 1.5}"/>
    ${glow ? `<circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="none" stroke="${pal.primary}" stroke-opacity="0.55" stroke-width="3"/>` : ''}
    ${bladeSvg}
    <circle cx="${cx}" cy="${cy}" r="${Math.max(4, r * 0.22)}" fill="${glow ? pal.light : '#64748B'}"/>
  `;
}

function drawLaptopGaming(variant, pal, label) {
  const v = variant % 6;
  const tag = escXml(label.slice(0, 18));
  if (v === 0) {
    // Chính diện gờ tản nhiệt sau + LED gầm + phím RGB
    return `
      <rect x="172" y="82" width="256" height="170" rx="12" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="184" y="94" width="232" height="144" rx="6" fill="url(#accentGrad)"/>
      <polygon points="184,238 280,120 350,185 416,105 416,238" fill="#0F172A" fill-opacity="0.32"/>
      <text x="300" y="172" font-family="sans-serif" font-size="16" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <rect x="275" y="248" width="50" height="8" rx="3" fill="${pal.primary}"/>
      <polygon points="164,254 436,254 468,354 132,354" fill="#1E293B" stroke="#334155" stroke-width="2.5"/>
      <rect x="180" y="264" width="240" height="44" rx="4" fill="#0F172A"/>
      ${drawKeyRows(186, 268, 228, 36, 4, 13, pal.light, pal.accent)}
      <rect x="256" y="316" width="88" height="28" rx="5" fill="#0F172A" stroke="#475569" stroke-width="1.2"/>
      <rect x="136" y="352" width="328" height="7" rx="3.5" fill="${pal.primary}"/>
      <rect x="160" y="353" width="280" height="3" rx="1.5" fill="${pal.light}"/>
    `;
  }
  if (v === 1) {
    // Màn 16:10 viền siêu mỏng + hốc tản nhiệt nhô hai bên + numpad xanh băng
    return `
      <rect x="162" y="76" width="276" height="180" rx="10" fill="#111827" stroke="${pal.light}" stroke-width="2"/>
      <rect x="170" y="84" width="260" height="162" rx="5" fill="#0B1120"/>
      <circle cx="300" cy="165" r="52" fill="${pal.primary}" fill-opacity="0.22"/>
      <path d="M262 165 L300 125 L338 165 L300 205 Z" fill="none" stroke="${pal.light}" stroke-width="3.5"/>
      <text x="300" y="170" font-family="sans-serif" font-size="13" font-weight="700" fill="#F8FAFC" text-anchor="middle">${tag}</text>
      <polygon points="150,256 450,256 474,352 126,352" fill="#0F172A" stroke="#475569" stroke-width="2"/>
      <rect x="158" y="256" width="28" height="10" rx="2" fill="${pal.primary}"/>
      <rect x="414" y="256" width="28" height="10" rx="2" fill="${pal.primary}"/>
      ${drawKeyRows(170, 270, 200, 38, 4, 11, '#334155', pal.light)}
      ${drawKeyRows(378, 270, 52, 38, 4, 3, pal.primary, pal.accent)}
      <rect x="238" y="316" width="96" height="28" rx="5" fill="#1E293B" stroke="#475569"/>
    `;
  }
  if (v === 2) {
    // Khung nhôm trắng/bạc siêu mỏng (Zephyrus) màn OLED + touchpad kính lớn
    return `
      <rect x="176" y="84" width="248" height="166" rx="11" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2.5"/>
      <rect x="184" y="92" width="232" height="148" rx="6" fill="#090D16"/>
      <circle cx="265" cy="155" r="44" fill="${pal.primary}" fill-opacity="0.4"/>
      <circle cx="332" cy="175" r="36" fill="${pal.accent}" fill-opacity="0.35"/>
      <text x="300" y="170" font-family="sans-serif" font-size="15" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <polygon points="172,250 428,250 456,352 144,352" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="184" y="258" width="232" height="44" rx="5" fill="#CBD5E1" fill-opacity="0.4"/>
      ${drawKeyRows(190, 263, 220, 34, 4, 12, '#FFFFFF', pal.primary)}
      <rect x="236" y="309" width="128" height="36" rx="6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
      <line x1="210" y1="250" x2="390" y2="250" stroke="${pal.primary}" stroke-width="3"/>
    `;
  }
  if (v === 3) {
    // Góc nhìn nghiêng 3D (3/4 sang trái) lộ cổng hông & khe gió phát sáng
    return `
      <polygon points="210,82 442,108 424,256 184,228" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <polygon points="218,92 430,115 414,244 196,220" fill="url(#accentGrad)"/>
      <text x="312" y="178" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle" transform="rotate(6 312 178)">${tag}</text>
      <polygon points="184,228 424,256 328,354 106,314" fill="#1E293B" stroke="#475569" stroke-width="2.5"/>
      <polygon points="106,314 328,354 328,366 106,326" fill="#0F172A" stroke="#334155"/>
      <rect x="145" y="328" width="18" height="4" rx="1" fill="${pal.light}" transform="rotate(10 145 328)"/>
      <rect x="175" y="334" width="22" height="4" rx="1" fill="${pal.primary}" transform="rotate(10 175 334)"/>
      <polygon points="200,244 378,266 336,312 162,286" fill="#0F172A"/>
      <line x1="186" y1="264" x2="356" y2="286" stroke="${pal.light}" stroke-width="2" stroke-dasharray="10 4"/>
      <line x1="176" y1="276" x2="346" y2="298" stroke="${pal.accent}" stroke-width="2" stroke-dasharray="10 4"/>
      <polygon points="212,306 276,316 258,338 194,327" fill="#334155"/>
    `;
  }
  if (v === 4) {
    // Khung 18-inch hầm hố có 2 dải loa bên cạnh phím + LED mũi máy
    return `
      <rect x="150" y="78" width="300" height="178" rx="10" fill="#0F172A" stroke="${pal.primary}" stroke-width="2.5"/>
      <rect x="160" y="88" width="280" height="158" rx="4" fill="#111827"/>
      <path d="M160 210 L260 110 L350 185 L440 98 L440 246 L160 246 Z" fill="${pal.primary}" fill-opacity="0.35"/>
      <text x="300" y="168" font-family="sans-serif" font-size="16" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <polygon points="146,256 454,256 482,354 118,354" fill="#1E293B" stroke="#475569" stroke-width="2"/>
      <rect x="158" y="266" width="20" height="42" rx="4" fill="#0F172A" stroke="${pal.light}" stroke-width="1"/>
      <rect x="422" y="266" width="20" height="42" rx="4" fill="#0F172A" stroke="${pal.light}" stroke-width="1"/>
      ${drawKeyRows(186, 268, 228, 38, 4, 13, pal.primary, pal.light)}
      <rect x="252" y="314" width="96" height="28" rx="5" fill="#0F172A" stroke="${pal.light}" stroke-width="1.2"/>
      <path d="M126 354 L300 362 L474 354" fill="none" stroke="${pal.light}" stroke-width="4" stroke-linecap="round"/>
    `;
  }
  // v === 5: Góc nghiêng 3/4 sang phải vát đa giác kiểu TUF / Quân đội + WASD nổi bật
  return `
    <polygon points="158,108 390,82 416,228 176,256" fill="#1E293B" stroke="#475569" stroke-width="3"/>
    <polygon points="168,116 382,92 404,220 184,244" fill="#0F172A"/>
    <polygon points="184,244 290,130 404,220" fill="${pal.primary}" fill-opacity="0.45"/>
    <text x="290" y="176" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle" transform="rotate(-6 290 176)">${tag}</text>
    <polygon points="176,256 416,228 494,314 272,354" fill="#334155" stroke="#1E293B" stroke-width="2.5"/>
    <polygon points="272,354 494,314 494,326 272,366" fill="#0F172A"/>
    <polygon points="222,266 400,244 438,286 264,312" fill="#0F172A"/>
    <circle cx="266" cy="274" r="5" fill="${pal.accent}"/>
    <circle cx="280" cy="272" r="5" fill="${pal.accent}"/>
    <circle cx="273" cy="283" r="5" fill="${pal.accent}"/>
    <line x1="298" y1="274" x2="412" y2="260" stroke="#64748B" stroke-width="3" stroke-dasharray="9 4"/>
    <line x1="308" y1="286" x2="422" y2="272" stroke="${pal.light}" stroke-width="3" stroke-dasharray="9 4"/>
    <polygon points="322,316 386,304 404,326 340,338" fill="#1E293B" stroke="${pal.light}" stroke-width="1"/>
  `;
}

function drawLaptopOffice(variant, pal, label) {
  const v = variant % 6;
  const tag = escXml(label.slice(0, 18));
  if (v === 0) {
    // MacBook unibody bo tròn có tai thỏ + trackpad lớn
    return `
      <rect x="176" y="84" width="248" height="164" rx="14" fill="#1E293B" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="184" y="92" width="232" height="148" rx="8" fill="url(#accentGrad)"/>
      <rect x="282" y="92" width="36" height="8" rx="3" fill="#0F172A"/>
      <path d="M184 205 C235 160 320 220 416 155 L416 240 L184 240 Z" fill="#FFFFFF" fill-opacity="0.22"/>
      <text x="300" y="168" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <polygon points="172,248 428,248 456,350 144,350" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="190" y="256" width="220" height="44" rx="5" fill="#CBD5E1" fill-opacity="0.5"/>
      ${drawKeyRows(195, 260, 210, 36, 4, 13, '#0F172A', null)}
      <rect x="242" y="307" width="116" height="36" rx="6" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.2"/>
    `;
  }
  if (v === 1) {
    // Doanh nhân đen mờ (ThinkPad) với nút đỏ TrackPoint + 3 phím chuột trên
    return `
      <rect x="172" y="84" width="256" height="166" rx="5" fill="#111827" stroke="#374151" stroke-width="2.5"/>
      <rect x="182" y="94" width="236" height="146" rx="2" fill="#0F172A"/>
      <rect x="198" y="110" width="204" height="114" rx="4" fill="#1E293B" stroke="${pal.primary}" stroke-width="1.5"/>
      <text x="300" y="170" font-family="sans-serif" font-size="14" font-weight="700" fill="#F8FAFC" text-anchor="middle">${tag}</text>
      <polygon points="168,250 432,250 460,354 140,354" fill="#1F2937" stroke="#374151" stroke-width="2"/>
      ${drawKeyRows(186, 262, 228, 42, 4, 13, '#111827', null)}
      <circle cx="295" cy="282" r="5" fill="#EF4444"/>
      <rect x="256" y="309" width="28" height="6" rx="2" fill="#374151"/>
      <rect x="286" y="309" width="28" height="6" rx="2" fill="#EF4444"/>
      <rect x="316" y="309" width="28" height="6" rx="2" fill="#374151"/>
      <rect x="256" y="318" width="88" height="28" rx="4" fill="#111827" stroke="#4B5563"/>
    `;
  }
  if (v === 2) {
    // 2-in-1 gập chữ A / Tablet dựng đứng kèm bút cảm ứng Stylus
    return `
      <polygon points="180,342 292,108 308,108 416,342 394,342 298,136 202,342" fill="#334155"/>
      <polygon points="162,336 286,98 418,128 312,354" fill="#0F172A" stroke="#64748B" stroke-width="2.5"/>
      <polygon points="176,326 290,112 404,138 302,340" fill="url(#accentGrad)"/>
      <text x="292" y="230" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle" transform="rotate(12 292 230)">${tag}</text>
      <rect x="444" y="138" width="12" height="186" rx="6" fill="#1E293B" stroke="${pal.light}" stroke-width="1.5" transform="rotate(14 450 230)"/>
      <polygon points="424,316 434,320 424,334" fill="${pal.primary}"/>
    `;
  }
  if (v === 3) {
    // Góc nghiêng 3/4 siêu mỏng dạng nêm (Zenbook/Gram)
    return `
      <polygon points="204,88 438,112 420,254 182,226" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <polygon points="212,96 428,118 412,244 190,218" fill="url(#accentGrad)"/>
      <text x="310" y="176" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle" transform="rotate(6 310 176)">${tag}</text>
      <polygon points="182,226 420,254 328,352 108,312" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
      <polygon points="108,312 328,352 326,358 108,318" fill="#94A3B8"/>
      <polygon points="196,242 374,264 334,308 160,282" fill="#E2E8F0"/>
      <polygon points="214,306 276,316 260,336 198,325" fill="#FFFFFF" stroke="#CBD5E1"/>
    `;
  }
  if (v === 4) {
    // Khung bạc 16" có bàn phím số Numpad đầy đủ và touchpad lệch trái
    return `
      <rect x="160" y="80" width="280" height="172" rx="10" fill="#1E293B" stroke="#94A3B8" stroke-width="2.5"/>
      <rect x="168" y="88" width="264" height="154" rx="5" fill="#FFFFFF"/>
      <rect x="178" y="98" width="244" height="32" rx="4" fill="${pal.bg}"/>
      <rect x="178" y="138" width="150" height="92" rx="6" fill="url(#accentGrad)"/>
      <rect x="336" y="138" width="86" height="92" rx="6" fill="${pal.tint}"/>
      <text x="253" y="188" font-family="sans-serif" font-size="12" font-weight="700" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <polygon points="154,252 446,252 472,352 128,352" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
      ${drawKeyRows(168, 264, 206, 40, 4, 11, '#334155', null)}
      ${drawKeyRows(380, 264, 54, 40, 4, 3, '#475569', pal.primary)}
      <rect x="216" y="312" width="106" height="32" rx="5" fill="#F8FAFC" stroke="#CBD5E1"/>
    `;
  }
  // v === 5: Laptop sáng tạo 2 màn hình (màn phụ phía trên bàn phím)
  return `
    <rect x="174" y="82" width="252" height="162" rx="10" fill="#0F172A" stroke="#475569" stroke-width="2.5"/>
    <rect x="182" y="90" width="236" height="146" rx="5" fill="url(#accentGrad)"/>
    <text x="300" y="165" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle">${tag}</text>
    <polygon points="170,244 430,244 462,356 138,356" fill="#334155" stroke="#1E293B" stroke-width="2"/>
    <polygon points="176,248 424,248 434,278 166,278" fill="#0F172A" stroke="${pal.light}" stroke-width="1.5"/>
    <rect x="180" y="252" width="240" height="22" rx="3" fill="${pal.primary}" fill-opacity="0.4"/>
    ${drawKeyRows(170, 286, 260, 34, 3, 13, '#1E293B', pal.accent)}
    <rect x="248" y="325" width="104" height="24" rx="4" fill="#1E293B" stroke="#64748B"/>
  `;
}

function drawPcGaming(variant, pal, label) {
  const v = variant % 6;
  if (v === 0) {
    // Case bể cá 2 buồng kính cong không cột góc, 3 quạt vòng ARGB dọc + LCD nước
    return `
      <rect x="178" y="68" width="244" height="304" rx="18" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="190" y="80" width="220" height="268" rx="12" fill="#090D16" stroke="${pal.light}" stroke-opacity="0.5" stroke-width="1.5"/>
      <rect x="200" y="90" width="144" height="16" rx="4" fill="#1E293B"/>
      <circle cx="226" cy="98" r="5" fill="${pal.light}"/>
      <circle cx="272" cy="98" r="5" fill="${pal.accent}"/>
      <circle cx="318" cy="98" r="5" fill="${pal.primary}"/>
      ${drawFan(380, 128, 22, pal)}
      ${drawFan(380, 182, 22, pal)}
      ${drawFan(380, 236, 22, pal)}
      <circle cx="264" cy="166" r="24" fill="#1E293B" stroke="${pal.light}" stroke-width="2.5"/>
      <text x="264" y="170" font-family="monospace" font-size="11" font-weight="700" fill="${pal.light}" text-anchor="middle">34°C</text>
      <rect x="204" y="216" width="144" height="28" rx="5" fill="#1E293B" stroke="${pal.primary}" stroke-width="1.5"/>
      <line x1="214" y1="230" x2="338" y2="230" stroke="${pal.light}" stroke-width="3"/>
      <rect x="190" y="348" width="220" height="14" rx="4" fill="#1E293B"/>
      <rect x="196" y="372" width="32" height="8" rx="3" fill="#334155"/>
      <rect x="372" y="372" width="32" height="8" rx="3" fill="#334155"/>
    `;
  }
  if (v === 1) {
    // Mid-tower mặt lưới đa giác nhìn 3/4 với 3 quạt RGB trước + kính hông lộ tản khí
    return `
      <polygon points="168,82 268,66 268,368 168,354" fill="#1E293B" stroke="#475569" stroke-width="2"/>
      <polygon points="268,66 426,84 426,356 268,368" fill="#0F172A" stroke="#334155" stroke-width="2.5"/>
      <polygon points="280,84 414,98 414,296 280,296" fill="#060A14" stroke="${pal.primary}" stroke-opacity="0.5"/>
      ${drawFan(218, 134, 30, pal)}
      ${drawFan(218, 212, 30, pal)}
      ${drawFan(218, 290, 30, pal)}
      <rect x="316" y="128" width="54" height="66" rx="6" fill="#334155" stroke="${pal.light}" stroke-width="1.5"/>
      <line x1="324" y1="142" x2="362" y2="142" stroke="#94A3B8" stroke-width="2"/>
      <line x1="324" y1="156" x2="362" y2="156" stroke="#94A3B8" stroke-width="2"/>
      <line x1="324" y1="170" x2="362" y2="170" stroke="#94A3B8" stroke-width="2"/>
      <rect x="292" y="218" width="108" height="24" rx="4" fill="#1E293B" stroke="${pal.accent}"/>
      <rect x="280" y="308" width="134" height="42" rx="4" fill="#1E293B"/>
    `;
  }
  if (v === 2) {
    // Case Mini-ITX SFF nhỏ gọn dạng hộp tổ ong + dải gỗ + VGA dọc
    return `
      <rect x="172" y="132" width="256" height="218" rx="16" fill="#334155" stroke="#1E293B" stroke-width="3"/>
      <rect x="184" y="144" width="26" height="194" rx="8" fill="#92400E"/>
      <rect x="220" y="144" width="194" height="194" rx="10" fill="#0F172A" stroke="${pal.light}" stroke-opacity="0.5"/>
      ${drawFan(272, 232, 38, pal, 9, true)}
      ${drawFan(362, 232, 38, pal, 9, true)}
      <rect x="234" y="160" width="166" height="18" rx="4" fill="#1E293B"/>
      <circle cx="197" cy="170" r="6" fill="${pal.accent}"/>
      <rect x="192" y="350" width="38" height="10" rx="4" fill="#1E293B"/>
      <rect x="370" y="350" width="38" height="10" rx="4" fill="#1E293B"/>
    `;
  }
  if (v === 3) {
    // Full-tower Snow White trắng toàn bộ + màn hình thông số dưới nguồn
    return `
      <rect x="188" y="64" width="224" height="310" rx="16" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="200" y="78" width="200" height="232" rx="10" fill="#EFF6FF" stroke="#93C5FD" stroke-width="1.5"/>
      <rect x="200" y="318" width="200" height="42" rx="8" fill="#E2E8F0"/>
      <rect x="218" y="327" width="84" height="24" rx="4" fill="#0F172A"/>
      <text x="260" y="343" font-family="monospace" font-size="11" font-weight="700" fill="${pal.light}" text-anchor="middle">${escXml(label.slice(0, 10))}</text>
      <circle cx="272" cy="156" r="24" fill="#FFFFFF" stroke="${pal.primary}" stroke-width="2.5"/>
      <path d="M272 132 C310 100 345 100 368 122" fill="none" stroke="${pal.primary}" stroke-width="5" stroke-linecap="round"/>
      <rect x="216" y="216" width="154" height="30" rx="6" fill="#FFFFFF" stroke="${pal.primary}" stroke-width="2"/>
      <line x1="228" y1="231" x2="358" y2="231" stroke="${pal.accent}" stroke-width="4" stroke-linecap="round"/>
      ${drawFan(376, 130, 18, pal)}
      ${drawFan(376, 178, 18, pal)}
    `;
  }
  if (v === 4) {
    // Mid-tower mặt trước nan gỗ óc chó dọc (North Wood) + nút đồng
    return `
      <polygon points="172,78 256,66 256,368 172,354" fill="#451A03" stroke="#78350F" stroke-width="2"/>
      <line x1="186" y1="84" x2="186" y2="348" stroke="#92400E" stroke-width="5"/>
      <line x1="202" y1="82" x2="202" y2="352" stroke="#B45309" stroke-width="5"/>
      <line x1="218" y1="80" x2="218" y2="356" stroke="#92400E" stroke-width="5"/>
      <line x1="234" y1="78" x2="234" y2="360" stroke="#B45309" stroke-width="5"/>
      <circle cx="244" cy="84" r="4" fill="#F59E0B"/>
      <polygon points="256,66 426,84 426,356 256,368" fill="#1E293B" stroke="#334155" stroke-width="2.5"/>
      <rect x="272" y="88" width="138" height="200" rx="6" fill="#0F172A" stroke="#D97706" stroke-opacity="0.45"/>
      <circle cx="326" cy="166" r="22" fill="#1E293B" stroke="#FBBF24" stroke-width="2"/>
      <rect x="284" y="218" width="114" height="24" rx="4" fill="#334155" stroke="#F59E0B"/>
      <rect x="272" y="302" width="138" height="44" rx="4" fill="#0F172A"/>
    `;
  }
  // v === 5: Khung Open-Frame nghiêng chữ Z viễn tưởng
  return `
    <polygon points="220,76 410,76 370,364 180,364" fill="#0F172A" stroke="${pal.primary}" stroke-width="3"/>
    <polygon points="234,94 394,94 360,342 200,342" fill="#1E293B" fill-opacity="0.85" stroke="${pal.light}" stroke-width="1.5"/>
    <path d="M240 124 L350 124 L330 220 L230 220" fill="none" stroke="${pal.accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${drawFan(328, 168, 28, pal)}
    <rect x="220" y="246" width="138" height="28" rx="5" fill="#0F172A" stroke="${pal.light}" stroke-width="2"/>
    <rect x="164" y="358" width="222" height="14" rx="6" fill="#334155"/>
  `;
}

function drawPcOffice(variant, pal, label) {
  const v = variant % 5;
  if (v === 0) {
    // M-ATX đứng xước phay kim loại tối giản + dải chỉ sáng dọc
    return `
      <rect x="222" y="72" width="156" height="296" rx="12" fill="#1E293B" stroke="#334155" stroke-width="2.5"/>
      <rect x="234" y="84" width="132" height="272" rx="6" fill="#0F172A"/>
      <rect x="250" y="84" width="5" height="272" fill="${pal.primary}"/>
      <circle cx="306" cy="126" r="11" fill="#1E293B" stroke="${pal.light}" stroke-width="2"/>
      <rect x="282" y="160" width="48" height="8" rx="2" fill="#334155"/>
      <rect x="282" y="178" width="48" height="8" rx="2" fill="#334155"/>
      <rect x="234" y="316" width="132" height="28" fill="#1E293B" fill-opacity="0.5"/>
      <rect x="236" y="368" width="28" height="8" rx="3" fill="#475569"/>
      <rect x="336" y="368" width="28" height="8" rx="3" fill="#475569"/>
    `;
  }
  if (v === 1) {
    // Mini PC hộp vuông bo góc nhỏ gọn (Mac mini / NUC)
    return `
      <rect x="166" y="182" width="268" height="96" rx="24" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2.5"/>
      <rect x="166" y="256" width="268" height="28" rx="12" fill="#1E293B"/>
      <rect x="224" y="206" width="152" height="24" rx="12" fill="#F8FAFC"/>
      <rect x="230" y="266" width="18" height="6" rx="2" fill="#64748B"/>
      <rect x="256" y="266" width="18" height="6" rx="2" fill="#64748B"/>
      <circle cx="388" cy="269" r="4" fill="${pal.primary}"/>
      <text x="300" y="222" font-family="sans-serif" font-size="12" font-weight="700" fill="${pal.dark}" text-anchor="middle">${escXml(label.slice(0, 16))}</text>
    `;
  }
  if (v === 2) {
    // SFF siêu mỏng đứng (OptiPlex / ThinkCentre) mặt lưới vân kim cương
    return `
      <rect x="242" y="80" width="116" height="288" rx="10" fill="#111827" stroke="#4B5563" stroke-width="2.5"/>
      <rect x="252" y="92" width="96" height="172" rx="4" fill="#1F2937"/>
      <line x1="258" y1="112" x2="342" y2="112" stroke="#374151" stroke-width="3"/>
      <line x1="258" y1="128" x2="342" y2="128" stroke="#374151" stroke-width="3"/>
      <line x1="258" y1="144" x2="342" y2="144" stroke="#374151" stroke-width="3"/>
      <line x1="258" y1="160" x2="342" y2="160" stroke="#374151" stroke-width="3"/>
      <circle cx="300" cy="296" r="10" fill="${pal.primary}"/>
      <rect x="276" y="324" width="48" height="14" rx="3" fill="#374151"/>
    `;
  }
  if (v === 3) {
    // All-in-One liền màn 24" chân đế vòm bạc + bàn phím không dây mảnh
    return `
      <rect x="148" y="82" width="304" height="186" rx="12" fill="#1E293B" stroke="#94A3B8" stroke-width="3"/>
      <rect x="156" y="90" width="288" height="156" rx="6" fill="url(#accentGrad)"/>
      <rect x="156" y="246" width="288" height="20" fill="#E2E8F0"/>
      <text x="300" y="172" font-family="sans-serif" font-size="15" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(label.slice(0, 18))}</text>
      <path d="M266 268 L252 328 L348 328 L334 268 Z" fill="#CBD5E1"/>
      <rect x="220" y="324" width="160" height="10" rx="5" fill="#94A3B8"/>
      <rect x="196" y="346" width="170" height="22" rx="6" fill="#E2E8F0" stroke="#CBD5E1"/>
      <ellipse cx="392" cy="357" rx="18" ry="11" fill="#E2E8F0" stroke="#CBD5E1"/>
    `;
  }
  // v === 4: Thùng Workstation bạc/xám vát cạnh cách âm phẳng
  return `
    <polygon points="212,72 388,72 404,96 404,368 196,368 196,96" fill="#334155" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="218" y="98" width="164" height="248" rx="6" fill="#475569"/>
    <rect x="234" y="114" width="132" height="12" rx="6" fill="${pal.primary}"/>
    <circle cx="300" cy="214" r="32" fill="#334155" stroke="#94A3B8" stroke-width="2"/>
    <text x="300" y="218" font-family="sans-serif" font-size="11" font-weight="700" fill="#F8FAFC" text-anchor="middle">WORKSTATION</text>
    <rect x="212" y="368" width="176" height="10" rx="4" fill="#1E293B"/>
  `;
}

function drawCpu(variant, pal, label) {
  const v = variant % 5;
  const tag = escXml(label.slice(0, 16));
  if (v === 0) {
    // Intel LGA1700 chữ nhật đứng mạ niken có tai bậc hai bên
    return `
      <rect x="202" y="84" width="196" height="266" rx="14" fill="#065F46" stroke="#047857" stroke-width="3"/>
      <path d="M222 104 H378 V186 H392 V248 H378 V330 H222 V248 H208 V186 H222 Z" fill="url(#metalGrad)" stroke="#64748B" stroke-width="2.5"/>
      <rect x="242" y="132" width="116" height="170" rx="8" fill="#F8FAFC" fill-opacity="0.45"/>
      <text x="300" y="196" font-family="sans-serif" font-size="15" font-weight="800" fill="#0F172A" text-anchor="middle">${tag}</text>
      <text x="300" y="220" font-family="monospace" font-size="12" font-weight="700" fill="${pal.primary}" text-anchor="middle">LGA1700</text>
      <circle cx="232" cy="316" r="6" fill="#F59E0B"/>
    `;
  }
  if (v === 1) {
    // AMD Ryzen AM5 hình vuông khuyết 8 rãnh bạch tuộc quanh viền
    return `
      <rect x="180" y="100" width="240" height="240" rx="16" fill="#064E3B" stroke="#065F46" stroke-width="3"/>
      <path d="M228 118 H266 V136 H334 V118 H372 V146 H354 V206 H372 V234 H354 V294 H372 V322 H334 V304 H266 V322 H228 V294 H246 V234 H228 V206 H246 V146 H228 Z" fill="url(#metalGrad)" stroke="#64748B" stroke-width="2"/>
      <text x="300" y="216" font-family="sans-serif" font-size="15" font-weight="800" fill="#0F172A" text-anchor="middle">RYZEN</text>
      <text x="300" y="238" font-family="monospace" font-size="12" font-weight="700" fill="${pal.primary}" text-anchor="middle">${tag}</text>
      <rect x="280" y="122" width="40" height="8" rx="2" fill="#F59E0B"/>
      <rect x="280" y="310" width="40" height="8" rx="2" fill="#F59E0B"/>
    `;
  }
  if (v === 2) {
    // Hộp bán lẻ + chip AM5 đặt lệch phía trước có lớp đệm 3D V-Cache
    return `
      <rect x="172" y="84" width="166" height="246" rx="12" fill="#1E293B" stroke="${pal.primary}" stroke-width="2.5"/>
      <rect x="188" y="102" width="134" height="58" rx="6" fill="url(#accentGrad)"/>
      <text x="255" y="136" font-family="sans-serif" font-size="15" font-weight="800" fill="#FFFFFF" text-anchor="middle">3D V-CACHE</text>
      <rect x="210" y="182" width="90" height="90" rx="8" fill="#0F172A" stroke="#64748B"/>
      <rect x="276" y="176" width="160" height="160" rx="12" fill="#065F46" stroke="${pal.light}" stroke-width="2.5"/>
      <rect x="298" y="198" width="116" height="116" rx="10" fill="url(#metalGrad)" stroke="#475569" stroke-width="2"/>
      <text x="356" y="260" font-family="sans-serif" font-size="13" font-weight="800" fill="#0F172A" text-anchor="middle">${tag}</text>
    `;
  }
  if (v === 3) {
    // Intel Core Ultra LGA1851 màu titan tối + sơ đồ 4 tile
    return `
      <rect x="160" y="96" width="176" height="236" rx="12" fill="#0F172A" stroke="${pal.light}" stroke-width="2.5"/>
      <rect x="180" y="120" width="136" height="188" rx="10" fill="#475569" stroke="#94A3B8" stroke-width="2"/>
      <text x="248" y="210" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <text x="248" y="232" font-family="monospace" font-size="11" fill="${pal.light}" text-anchor="middle">AI NPU READY</text>
      <rect x="354" y="126" width="90" height="82" rx="8" fill="${pal.primary}" fill-opacity="0.85"/>
      <rect x="354" y="218" width="90" height="82" rx="8" fill="${pal.accent}" fill-opacity="0.85"/>
      <text x="399" y="172" font-family="monospace" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle">COMPUTE</text>
      <text x="399" y="264" font-family="monospace" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle">GPU + NPU</text>
    `;
  }
  // v === 4: Góc nhìn kép mặt trên IHS xếp chồng lên mặt dưới chân tiếp xúc mạ vàng
  return `
    <rect x="220" y="126" width="210" height="210" rx="14" fill="#047857" stroke="#065F46" stroke-width="2.5"/>
    <rect x="236" y="142" width="178" height="178" rx="6" fill="#F59E0B" fill-opacity="0.8"/>
    <rect x="290" y="196" width="70" height="70" rx="4" fill="#047857"/>
    <rect x="168" y="84" width="210" height="210" rx="14" fill="#065F46" stroke="#34D399" stroke-width="2"/>
    <rect x="188" y="104" width="170" height="170" rx="12" fill="url(#metalGrad)" stroke="#64748B" stroke-width="2"/>
    <text x="273" y="192" font-family="sans-serif" font-size="14" font-weight="800" fill="#0F172A" text-anchor="middle">${tag}</text>
  `;
}

function drawMainboard(variant, pal, label) {
  const v = variant % 5;
  if (v === 0) {
    // ATX cỡ lớn đen nhám, giáp I/O phát sáng, 4 khe RAM, 3 M.2, 3 PCIe
    return `
      <rect x="182" y="68" width="236" height="304" rx="10" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="194" y="82" width="38" height="122" rx="6" fill="#1E293B" stroke="${pal.light}" stroke-width="1.5"/>
      <line x1="202" y1="96" x2="224" y2="118" stroke="${pal.primary}" stroke-width="3"/>
      <rect x="246" y="82" width="74" height="18" rx="3" fill="#334155"/>
      <rect x="248" y="114" width="70" height="70" rx="6" fill="#1E293B" stroke="#94A3B8" stroke-width="2"/>
      <rect x="334" y="92" width="7" height="106" rx="2" fill="${pal.primary}"/>
      <rect x="347" y="92" width="7" height="106" rx="2" fill="#475569"/>
      <rect x="360" y="92" width="7" height="106" rx="2" fill="${pal.primary}"/>
      <rect x="373" y="92" width="7" height="106" rx="2" fill="#475569"/>
      <rect x="202" y="218" width="124" height="16" rx="3" fill="#334155" stroke="${pal.light}"/>
      <rect x="202" y="246" width="144" height="12" rx="2" fill="#94A3B8"/>
      <rect x="202" y="274" width="144" height="12" rx="2" fill="#64748B"/>
      <rect x="202" y="302" width="124" height="16" rx="3" fill="#334155"/>
      <rect x="336" y="286" width="66" height="66" rx="8" fill="#1E293B" stroke="${pal.primary}" stroke-width="2"/>
    `;
  }
  if (v === 1) {
    // Micro-ATX vuông tản VRM nhôm phay bạc lớn
    return `
      <rect x="176" y="88" width="248" height="252" rx="10" fill="#1E293B" stroke="#475569" stroke-width="3"/>
      <rect x="188" y="102" width="44" height="114" rx="6" fill="url(#metalGrad)"/>
      <rect x="240" y="100" width="84" height="22" rx="4" fill="url(#metalGrad)"/>
      <rect x="248" y="136" width="68" height="68" rx="6" fill="#0F172A" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="336" y="106" width="6" height="100" fill="${pal.light}"/>
      <rect x="348" y="106" width="6" height="100" fill="#64748B"/>
      <rect x="360" y="106" width="6" height="100" fill="${pal.light}"/>
      <rect x="372" y="106" width="6" height="100" fill="#64748B"/>
      <rect x="200" y="232" width="136" height="18" rx="4" fill="url(#metalGrad)"/>
      <rect x="200" y="264" width="150" height="12" rx="2" fill="#CBD5E1"/>
      <rect x="200" y="294" width="130" height="12" rx="2" fill="#64748B"/>
      <rect x="346" y="268" width="60" height="54" rx="8" fill="url(#metalGrad)" stroke="${pal.primary}" stroke-width="2"/>
    `;
  }
  if (v === 2) {
    // Mini-ITX vuông nhỏ gọn: tháp I/O + 2 khe RAM + 1 PCIe x16 sát đáy
    return `
      <rect x="196" y="108" width="208" height="208" rx="12" fill="#0F172A" stroke="${pal.primary}" stroke-width="3"/>
      <rect x="208" y="120" width="42" height="132" rx="6" fill="#334155" stroke="${pal.light}" stroke-width="1.5"/>
      <rect x="262" y="132" width="82" height="82" rx="8" fill="#1E293B" stroke="#94A3B8" stroke-width="2"/>
      <rect x="362" y="124" width="8" height="108" rx="2" fill="${pal.light}"/>
      <rect x="376" y="124" width="8" height="108" rx="2" fill="${pal.accent}"/>
      <rect x="218" y="264" width="144" height="20" rx="4" fill="#334155" stroke="${pal.primary}"/>
      <rect x="212" y="294" width="174" height="12" rx="2" fill="#CBD5E1"/>
    `;
  }
  if (v === 3) {
    // Bo mạch chiến thuật TUF/AORUS họa tiết vát góc vàng/cam + pin CMOS lộ
    return `
      <rect x="176" y="84" width="248" height="260" rx="10" fill="#111827" stroke="${pal.primary}" stroke-width="3"/>
      <polygon points="188,96 238,96 226,210 188,210" fill="#1F2937" stroke="#F59E0B" stroke-width="2"/>
      <rect x="248" y="122" width="70" height="70" rx="6" fill="#1F2937" stroke="#F59E0B" stroke-width="2"/>
      <rect x="336" y="100" width="7" height="104" fill="#F59E0B"/>
      <rect x="350" y="100" width="7" height="104" fill="#4B5563"/>
      <rect x="364" y="100" width="7" height="104" fill="#F59E0B"/>
      <rect x="378" y="100" width="7" height="104" fill="#4B5563"/>
      <circle cx="294" cy="224" r="14" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <rect x="196" y="250" width="152" height="14" rx="2" fill="#F59E0B"/>
      <rect x="196" y="280" width="136" height="18" rx="4" fill="#374151"/>
      <polygon points="350,268 412,268 412,332 362,332 350,320" fill="#1F2937" stroke="#F59E0B" stroke-width="2"/>
    `;
  }
  // v === 4: ATX White-PCB trắng toàn tập
  return `
    <rect x="182" y="68" width="236" height="304" rx="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
    <rect x="194" y="82" width="42" height="126" rx="6" fill="#E2E8F0" stroke="${pal.primary}" stroke-width="1.5"/>
    <rect x="248" y="82" width="72" height="18" rx="4" fill="#E2E8F0"/>
    <rect x="248" y="114" width="72" height="72" rx="6" fill="#FFFFFF" stroke="#94A3B8" stroke-width="2"/>
    <rect x="336" y="92" width="7" height="106" fill="${pal.primary}"/>
    <rect x="349" y="92" width="7" height="106" fill="#CBD5E1"/>
    <rect x="362" y="92" width="7" height="106" fill="${pal.primary}"/>
    <rect x="375" y="92" width="7" height="106" fill="#CBD5E1"/>
    <rect x="202" y="220" width="132" height="18" rx="4" fill="#E2E8F0"/>
    <rect x="202" y="252" width="144" height="12" rx="2" fill="${pal.primary}"/>
    <rect x="202" y="284" width="144" height="12" rx="2" fill="#94A3B8"/>
    <rect x="340" y="284" width="64" height="64" rx="8" fill="#E2E8F0" stroke="${pal.primary}" stroke-width="2"/>
  `;
}

function drawVga(variant, pal, label) {
  const v = variant % 6;
  if (v === 0) {
    // Card 3 quạt hầm hố + vệt LED + chân PCIe vàng
    return `
      <rect x="108" y="148" width="384" height="138" rx="14" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="96" y="136" width="14" height="162" rx="4" fill="#94A3B8"/>
      ${drawFan(186, 217, 44, pal)}
      ${drawFan(300, 217, 44, pal)}
      ${drawFan(414, 217, 44, pal)}
      <line x1="130" y1="158" x2="470" y2="158" stroke="${pal.light}" stroke-width="4" stroke-linecap="round"/>
      <rect x="164" y="286" width="104" height="12" rx="2" fill="#F59E0B"/>
    `;
  }
  if (v === 1) {
    // Card 2 quạt nhỏ gọn bo góc hai tông đen-bạc
    return `
      <rect x="148" y="146" width="304" height="142" rx="18" fill="#1E293B" stroke="#64748B" stroke-width="3"/>
      <rect x="136" y="134" width="14" height="166" rx="4" fill="#CBD5E1"/>
      ${drawFan(236, 217, 52, pal)}
      ${drawFan(368, 217, 52, pal)}
      <path d="M168 156 H430" stroke="${pal.primary}" stroke-width="4" stroke-linecap="round"/>
      <rect x="200" y="288" width="96" height="12" rx="2" fill="#F59E0B"/>
    `;
  }
  if (v === 2) {
    // Card 3 quạt phiên bản Trắng Bạc (Aero / Steel Legend)
    return `
      <rect x="108" y="148" width="384" height="138" rx="14" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="96" y="136" width="14" height="162" rx="4" fill="#E2E8F0"/>
      ${drawFan(186, 217, 44, pal)}
      ${drawFan(300, 217, 44, pal)}
      ${drawFan(414, 217, 44, pal)}
      <rect x="220" y="152" width="160" height="10" rx="5" fill="${pal.primary}"/>
      <rect x="164" y="286" width="104" height="12" rx="2" fill="#F59E0B"/>
    `;
  }
  if (v === 3) {
    // Founders Edition khung chữ X đúc nguyên khối (1 quạt trái + lá tản nhiệt đen phải)
    return `
      <rect x="128" y="146" width="344" height="144" rx="16" fill="#334155" stroke="#94A3B8" stroke-width="3"/>
      <path d="M138 156 L260 218 L138 280 M462 156 L340 218 L462 280" fill="none" stroke="#CBD5E1" stroke-width="5"/>
      ${drawFan(212, 218, 48, pal, 9, false)}
      <rect x="292" y="164" width="152" height="108" rx="8" fill="#0F172A"/>
      <line x1="304" y1="180" x2="432" y2="180" stroke="#475569" stroke-width="3"/>
      <line x1="304" y1="198" x2="432" y2="198" stroke="#475569" stroke-width="3"/>
      <line x1="304" y1="216" x2="432" y2="216" stroke="#475569" stroke-width="3"/>
      <line x1="304" y1="234" x2="432" y2="234" stroke="#475569" stroke-width="3"/>
      <line x1="304" y1="252" x2="432" y2="252" stroke="#475569" stroke-width="3"/>
      <rect x="182" y="290" width="98" height="12" rx="2" fill="#F59E0B"/>
    `;
  }
  if (v === 4) {
    // Card tản nước AIO Hybrid nối 2 ống dẫn lên két radiator 240mm phía trên
    return `
      <rect x="170" y="74" width="260" height="92" rx="10" fill="#1E293B" stroke="#475569" stroke-width="2.5"/>
      ${drawFan(242, 120, 36, pal)}
      ${drawFan(358, 120, 36, pal)}
      <path d="M398 166 C446 196 446 226 398 250" fill="none" stroke="#0F172A" stroke-width="9" stroke-linecap="round"/>
      <path d="M376 166 C422 196 422 226 376 250" fill="none" stroke="#334155" stroke-width="7" stroke-linecap="round"/>
      <rect x="148" y="226" width="276" height="114" rx="14" fill="#0F172A" stroke="${pal.light}" stroke-width="2.5"/>
      ${drawFan(224, 283, 40, pal)}
      <rect x="290" y="250" width="110" height="66" rx="8" fill="#1E293B" stroke="${pal.primary}" stroke-width="2"/>
      <text x="345" y="287" font-family="sans-serif" font-size="12" font-weight="700" fill="${pal.light}" text-anchor="middle">LIQUID</text>
      <rect x="184" y="340" width="96" height="10" rx="2" fill="#F59E0B"/>
    `;
  }
  // v === 5: Radeon góc cạnh đa giác xám súng + thanh LED dọc sống lưng
  return `
    <polygon points="116,154 472,146 492,208 476,284 116,284" fill="#1E293B" stroke="#475569" stroke-width="3"/>
    ${drawFan(190, 217, 42, pal)}
    ${drawFan(300, 217, 42, pal)}
    ${drawFan(410, 217, 42, pal)}
    <rect x="140" y="156" width="310" height="7" rx="3.5" fill="${pal.primary}"/>
    <rect x="168" y="284" width="100" height="12" rx="2" fill="#F59E0B"/>
  `;
}

function drawRam(variant, pal, label) {
  const v = variant % 5;
  if (v === 0) {
    // 2 thanh DDR5 xếp lệch có dải RGB cầu vồng chạy suốt đỉnh
    return `
      <rect x="118" y="138" width="330" height="84" rx="8" fill="#1E293B" stroke="#334155" stroke-width="2.5"/>
      <rect x="118" y="132" width="330" height="14" rx="6" fill="url(#accentGrad)"/>
      <rect x="152" y="232" width="330" height="84" rx="8" fill="#0F172A" stroke="#334155" stroke-width="2.5"/>
      <rect x="152" y="226" width="330" height="14" rx="6" fill="url(#accentGrad)"/>
      <rect x="172" y="316" width="290" height="12" rx="2" fill="#F59E0B"/>
      <rect x="310" y="316" width="12" height="12" fill="#F8FAFC"/>
      <text x="317" y="280" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle">${escXml(label.slice(0, 18))}</text>
    `;
  }
  if (v === 1) {
    // Tản nhôm bạc-đen uốn lượn chữ S (Trident Z5)
    return `
      <rect x="124" y="140" width="320" height="78" rx="10" fill="url(#metalGrad)" stroke="#64748B" stroke-width="2"/>
      <path d="M124 146 Q284 128 444 146" fill="none" stroke="${pal.light}" stroke-width="7" stroke-linecap="round"/>
      <rect x="156" y="234" width="320" height="78" rx="10" fill="#0F172A" stroke="#475569" stroke-width="2"/>
      <path d="M156 240 Q316 222 476 240" fill="none" stroke="${pal.primary}" stroke-width="7" stroke-linecap="round"/>
      <rect x="178" y="312" width="276" height="10" fill="#F59E0B"/>
    `;
  }
  if (v === 2) {
    // Dáng vuông cao Dominator với 10 ô LED vuông tách rời trên đỉnh
    let leds = '';
    for (let i = 0; i < 10; i++) {
      leds += `<rect x="${158 + i * 31}" y="206" width="20" height="12" rx="2" fill="${i % 2 === 0 ? pal.primary : pal.light}"/>`;
    }
    return `
      <rect x="120" y="128" width="330" height="74" rx="6" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="148" y="204" width="330" height="98" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2.5"/>
      ${leds}
      <text x="313" y="266" font-family="sans-serif" font-size="14" font-weight="800" fill="#0F172A" text-anchor="middle">${escXml(label.slice(0, 18))}</text>
      <rect x="168" y="302" width="290" height="10" fill="#F59E0B"/>
    `;
  }
  if (v === 3) {
    // Low-Profile không LED răng tản nhiệt thấp
    return `
      <path d="M122 160 L152 146 H420 L446 160 V222 H122 Z" fill="#1E293B" stroke="#475569" stroke-width="2"/>
      <path d="M154 246 L184 232 H452 L478 246 V308 H154 Z" fill="#0F172A" stroke="${pal.primary}" stroke-width="2"/>
      <line x1="190" y1="264" x2="442" y2="264" stroke="${pal.light}" stroke-width="3"/>
      <rect x="174" y="308" width="284" height="10" fill="#F59E0B"/>
    `;
  }
  // v === 4: RAM Laptop SO-DIMM ngắn lộ chip DRAM đen
  return `
    <rect x="170" y="148" width="260" height="148" rx="8" fill="#064E3B" stroke="#047857" stroke-width="2.5"/>
    <rect x="188" y="168" width="46" height="58" rx="4" fill="#0F172A"/>
    <rect x="246" y="168" width="46" height="58" rx="4" fill="#0F172A"/>
    <rect x="304" y="168" width="46" height="58" rx="4" fill="#0F172A"/>
    <rect x="362" y="168" width="46" height="58" rx="4" fill="#0F172A"/>
    <rect x="200" y="236" width="200" height="36" rx="4" fill="#F8FAFC"/>
    <text x="300" y="258" font-family="sans-serif" font-size="12" font-weight="700" fill="#0F172A" text-anchor="middle">${escXml(label.slice(0, 18))}</text>
    <rect x="184" y="296" width="232" height="12" fill="#F59E0B"/>
    <rect x="276" y="296" width="12" height="12" fill="#F8FAFC"/>
  `;
}

function drawSsd(variant, pal, label) {
  const v = variant % 5;
  if (v === 0) {
    // Thanh M.2 2280 NVMe mạch đen lộ chip điều khiển & tem nhãn
    return `
      <rect x="114" y="178" width="372" height="92" rx="8" fill="#0F172A" stroke="#334155" stroke-width="2.5"/>
      <rect x="108" y="190" width="22" height="68" rx="2" fill="#F59E0B"/>
      <rect x="148" y="194" width="52" height="60" rx="4" fill="url(#metalGrad)"/>
      <rect x="216" y="192" width="184" height="64" rx="5" fill="${pal.primary}"/>
      <text x="308" y="228" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle">${escXml(label.slice(0, 18))}</text>
      <rect x="414" y="194" width="50" height="60" rx="4" fill="#1E293B" stroke="#475569"/>
      <circle cx="482" cy="224" r="6" fill="#CBD5E1"/>
    `;
  }
  if (v === 1) {
    // Thanh M.2 2280 gắn khối tản nhiệt Heatsink nhôm xẻ rãnh 3D
    return `
      <rect x="114" y="168" width="372" height="110" rx="10" fill="#1E293B" stroke="${pal.light}" stroke-width="2.5"/>
      <line x1="140" y1="186" x2="460" y2="186" stroke="#475569" stroke-width="5"/>
      <line x1="140" y1="202" x2="460" y2="202" stroke="#475569" stroke-width="5"/>
      <line x1="140" y1="244" x2="460" y2="244" stroke="#475569" stroke-width="5"/>
      <line x1="140" y1="260" x2="460" y2="260" stroke="#475569" stroke-width="5"/>
      <rect x="140" y="216" width="320" height="14" rx="7" fill="${pal.primary}"/>
      <text x="300" y="227" font-family="monospace" font-size="10" font-weight="700" fill="#FFFFFF" text-anchor="middle">HEATSINK NVMe</text>
    `;
  }
  if (v === 2) {
    // Ổ SSD 2.5 inch SATA vỏ hộp kim loại bo góc
    return `
      <rect x="180" y="96" width="240" height="254" rx="18" fill="#1E293B" stroke="#475569" stroke-width="3"/>
      <rect x="196" y="114" width="208" height="218" rx="12" fill="#0F172A"/>
      <rect x="242" y="168" width="116" height="44" rx="8" fill="${pal.primary}"/>
      <text x="300" y="195" font-family="sans-serif" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle">SATA SSD</text>
      <circle cx="206" cy="124" r="4" fill="#64748B"/>
      <circle cx="394" cy="124" r="4" fill="#64748B"/>
      <circle cx="206" cy="322" r="4" fill="#64748B"/>
      <circle cx="394" cy="322" r="4" fill="#64748B"/>
    `;
  }
  if (v === 3) {
    // Ổ cứng cơ HDD 3.5" khung nhôm đúc có mâm đĩa tròn
    return `
      <rect x="186" y="84" width="228" height="278" rx="12" fill="#CBD5E1" stroke="#64748B" stroke-width="3"/>
      <circle cx="300" cy="198" r="82" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2.5"/>
      <circle cx="300" cy="198" r="24" fill="#64748B"/>
      <rect x="218" y="294" width="164" height="44" rx="6" fill="${pal.primary}"/>
      <text x="300" y="321" font-family="sans-serif" font-size="13" font-weight="700" fill="#FFFFFF" text-anchor="middle">${escXml(label.slice(0, 16))}</text>
    `;
  }
  // v === 4: SSD di động gắn ngoài bọc cao su chống sốc + móc treo + cáp USB-C
  return `
    <rect x="210" y="102" width="180" height="248" rx="26" fill="#1E293B" stroke="${pal.primary}" stroke-width="4"/>
    <circle cx="242" cy="134" r="10" fill="#F8FAFC" stroke="#64748B" stroke-width="2"/>
    <rect x="234" y="176" width="132" height="128" rx="12" fill="#0F172A"/>
    <text x="300" y="244" font-family="sans-serif" font-size="13" font-weight="800" fill="${pal.light}" text-anchor="middle">PORTABLE SSD</text>
    <path d="M300 350 C300 384 374 384 374 334" fill="none" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
  `;
}

function drawMonitor(variant, pal, label) {
  const v = variant % 6;
  const tag = escXml(label.slice(0, 18));
  if (v === 0) {
    // Màn phẳng Gaming 27" chân chữ V mở rộng
    return `
      <rect x="132" y="84" width="336" height="196" rx="10" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="140" y="92" width="320" height="176" rx="5" fill="url(#accentGrad)"/>
      <circle cx="300" cy="180" r="40" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2"/>
      <text x="300" y="185" font-family="sans-serif" font-size="14" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <rect x="288" y="280" width="24" height="58" fill="#1E293B"/>
      <path d="M300 326 L212 362 H242 L300 338 L358 362 H388 Z" fill="#1E293B" stroke="${pal.primary}" stroke-width="1.5"/>
    `;
  }
  if (v === 1) {
    // Màn văn phòng/đồ họa chân trụ tròn bạc + đế vuông phẳng
    return `
      <rect x="140" y="86" width="320" height="190" rx="8" fill="#1E293B" stroke="#94A3B8" stroke-width="2.5"/>
      <rect x="148" y="94" width="304" height="168" rx="4" fill="#FFFFFF"/>
      <rect x="164" y="110" width="90" height="136" rx="6" fill="${pal.bg}"/>
      <rect x="266" y="110" width="170" height="72" rx="6" fill="url(#accentGrad)"/>
      <text x="351" y="150" font-family="sans-serif" font-size="13" font-weight="700" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <rect x="266" y="192" width="170" height="54" rx="6" fill="${pal.tint}"/>
      <rect x="288" y="276" width="24" height="68" fill="#CBD5E1"/>
      <rect x="228" y="344" width="144" height="12" rx="4" fill="#94A3B8"/>
    `;
  }
  if (v === 2) {
    // Màn hình cong Ultrawide 34" tỉ lệ 21:9
    return `
      <path d="M98 106 Q300 132 502 106 L502 272 Q300 246 98 272 Z" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <path d="M108 116 Q300 140 492 116 L492 260 Q300 236 108 260 Z" fill="url(#accentGrad)"/>
      <text x="300" y="194" font-family="sans-serif" font-size="15" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
      <rect x="288" y="262" width="24" height="72" fill="#1E293B"/>
      <path d="M224 356 L300 328 L376 356" fill="none" stroke="#334155" stroke-width="10" stroke-linecap="round"/>
    `;
  }
  if (v === 3) {
    // Màn OLED siêu mỏng nền đen sâu + đế lục giác dẹt
    return `
      <rect x="134" y="84" width="332" height="196" rx="8" fill="#020617" stroke="${pal.light}" stroke-width="2"/>
      <circle cx="300" cy="182" r="56" fill="${pal.primary}" fill-opacity="0.35"/>
      <circle cx="300" cy="182" r="34" fill="url(#accentGrad)"/>
      <text x="300" y="187" font-family="sans-serif" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="middle">OLED</text>
      <rect x="292" y="280" width="16" height="58" fill="#334155"/>
      <polygon points="242,358 264,338 336,338 358,358" fill="#1E293B" stroke="#475569" stroke-width="2"/>
    `;
  }
  if (v === 4) {
    // Màn gắn tay đỡ kẹp bàn công thái học (Ergo Arm)
    return `
      <path d="M430 356 V218 L340 186" fill="none" stroke="#1E293B" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="406" y="346" width="48" height="14" rx="4" fill="#475569"/>
      <rect x="128" y="88" width="294" height="184" rx="8" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="136" y="96" width="278" height="168" rx="4" fill="url(#accentGrad)"/>
      <text x="275" y="185" font-family="sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" text-anchor="middle">${tag}</text>
    `;
  }
  // v === 5: Smart Monitor khung trắng + chân L bạc tối giản
  return `
    <rect x="126" y="82" width="348" height="204" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
    <rect x="136" y="92" width="328" height="182" rx="6" fill="url(#accentGrad)"/>
    <text x="300" y="188" font-family="sans-serif" font-size="15" font-weight="800" fill="#FFFFFF" text-anchor="middle">${tag}</text>
    <rect x="290" y="286" width="20" height="58" fill="#CBD5E1"/>
    <rect x="218" y="342" width="164" height="12" rx="6" fill="#E2E8F0" stroke="#CBD5E1"/>
  `;
}

function drawMouse(variant, pal, label) {
  const v = variant % 6;
  if (v === 0) {
    // Công thái học tay phải có cánh đỡ ngón cái + dải LED chữ V
    return `
      <path d="M238 148 C238 92 354 92 362 154 L368 274 C368 334 240 344 226 280 C210 250 218 198 238 148 Z" fill="#1E293B" stroke="#475569" stroke-width="3"/>
      <rect x="292" y="128" width="14" height="36" rx="7" fill="#0F172A" stroke="${pal.light}" stroke-width="1.5"/>
      <path d="M254 198 L300 228 L346 198" fill="none" stroke="${pal.light}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="232" cy="224" r="6" fill="${pal.primary}"/>
    `;
  }
  if (v === 1) {
    // Đối xứng dáng quả trứng nhỏ gọn mượt mà (G304)
    return `
      <rect x="234" y="102" width="132" height="236" rx="66" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <path d="M236 184 Q300 198 364 184" fill="none" stroke="#CBD5E1" stroke-width="2.5"/>
      <line x1="300" y1="104" x2="300" y2="188" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="292" y="126" width="16" height="36" rx="8" fill="#334155"/>
      <circle cx="300" cy="264" r="14" fill="${pal.primary}"/>
    `;
  }
  if (v === 2) {
    // Esports siêu nhẹ dáng eo đồng hồ cát liền khối
    return `
      <path d="M242 142 C244 96 356 96 358 142 L352 214 L362 280 C360 338 240 338 238 280 L248 214 Z" fill="${pal.primary}" stroke="${pal.dark}" stroke-width="3"/>
      <rect x="292" y="124" width="16" height="38" rx="8" fill="#0F172A"/>
      <line x1="250" y1="186" x2="350" y2="186" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2"/>
      <text x="300" y="274" font-family="sans-serif" font-size="11" font-weight="800" fill="#FFFFFF" text-anchor="middle">${escXml(label.slice(0, 12))}</text>
    `;
  }
  if (v === 3) {
    // Chuột siêu nhẹ khoét lỗ tổ ong lục giác
    return `
      <rect x="238" y="104" width="124" height="234" rx="62" fill="#0F172A" stroke="${pal.light}" stroke-width="3"/>
      <rect x="292" y="126" width="16" height="36" rx="8" fill="${pal.primary}"/>
      <circle cx="280" cy="236" r="8" fill="${pal.primary}"/>
      <circle cx="300" cy="226" r="8" fill="${pal.primary}"/>
      <circle cx="320" cy="236" r="8" fill="${pal.primary}"/>
      <circle cx="280" cy="260" r="8" fill="${pal.primary}"/>
      <circle cx="300" cy="250" r="8" fill="${pal.primary}"/>
      <circle cx="320" cy="260" r="8" fill="${pal.primary}"/>
      <circle cx="300" cy="274" r="8" fill="${pal.primary}"/>
    `;
  }
  if (v === 4) {
    // Văn phòng cao cấp dáng vòm cao có con lăn ngang kim loại
    return `
      <path d="M236 144 C236 92 364 92 364 148 L368 276 C368 334 238 338 230 278 Z" fill="#334155" stroke="#1E293B" stroke-width="3"/>
      <rect x="292" y="124" width="16" height="40" rx="8" fill="#CBD5E1"/>
      <rect x="224" y="196" width="14" height="38" rx="5" fill="#CBD5E1" stroke="#64748B"/>
      <path d="M254 220 C272 260 328 260 346 220" fill="none" stroke="${pal.light}" stroke-width="2.5"/>
    `;
  }
  // v === 5: Đặt nghiêng trên đế sạc nam châm RGB
  return `
    <ellipse cx="300" cy="322" rx="76" ry="20" fill="#0F172A" stroke="${pal.light}" stroke-width="3"/>
    <g transform="rotate(-14 300 214)">
      <path d="M244 138 C244 90 356 90 356 138 L360 264 C360 314 240 314 240 264 Z" fill="#1E293B" stroke="${pal.primary}" stroke-width="3"/>
      <rect x="292" y="118" width="16" height="36" rx="8" fill="${pal.light}"/>
      <line x1="256" y1="240" x2="344" y2="240" stroke="${pal.accent}" stroke-width="4" stroke-linecap="round"/>
    </g>
  `;
}

function drawKeyboard(variant, pal) {
  const v = variant % 6;
  if (v === 0) {
    // TKL 87 phím Retro 3 tông
    return `
      <rect x="108" y="148" width="384" height="154" rx="12" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="3"/>
      <rect x="122" y="162" width="286" height="126" rx="6" fill="#E2E8F0"/>
      ${drawKeyRows(128, 168, 274, 114, 5, 13, '#FFFFFF', pal.primary)}
      ${drawKeyRows(416, 168, 62, 42, 2, 3, '#94A3B8', pal.accent)}
      ${drawKeyRows(416, 240, 62, 42, 2, 3, '#64748B', pal.primary)}
    `;
  }
  if (v === 1) {
    // 75% gọn gàng có núm xoay kim loại góc trên phải
    return `
      <rect x="128" y="146" width="344" height="158" rx="14" fill="#1E293B" stroke="${pal.primary}" stroke-width="3"/>
      <rect x="142" y="160" width="316" height="130" rx="8" fill="#0F172A"/>
      ${drawKeyRows(148, 166, 282, 118, 5, 13, '#334155', pal.light)}
      <circle cx="444" cy="178" r="11" fill="url(#metalGrad)" stroke="${pal.light}" stroke-width="2"/>
      ${drawKeyRows(435, 198, 18, 86, 4, 1, pal.primary, null)}
    `;
  }
  if (v === 2) {
    // 60% esports kèm cáp xoắn Coiled Aviator góc trái
    return `
      <path d="M180 146 V112 H270" fill="none" stroke="${pal.primary}" stroke-width="5" stroke-linecap="round"/>
      <rect x="266" y="106" width="32" height="12" rx="4" fill="#CBD5E1"/>
      <rect x="148" y="148" width="304" height="138" rx="12" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      ${drawKeyRows(162, 162, 276, 110, 4, 12, '#1E293B', pal.light)}
    `;
  }
  if (v === 3) {
    // Fullsize 104 phím có Numpad + thanh cuộn media
    return `
      <rect x="88" y="148" width="424" height="156" rx="12" fill="#111827" stroke="#374151" stroke-width="3"/>
      <rect x="444" y="156" width="54" height="8" rx="4" fill="${pal.primary}"/>
      ${drawKeyRows(102, 168, 250, 120, 5, 13, '#1F2937', pal.light)}
      ${drawKeyRows(360, 246, 52, 42, 2, 3, '#374151', pal.accent)}
      ${drawKeyRows(420, 168, 78, 120, 5, 4, '#1F2937', pal.primary)}
    `;
  }
  if (v === 4) {
    // Alice chia 2 cụm nghiêng chữ V vào tâm
    return `
      <rect x="116" y="144" width="368" height="162" rx="16" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="3"/>
      <g transform="rotate(6 220 225)">
        ${drawKeyRows(134, 166, 152, 114, 5, 7, '#FFFFFF', pal.primary)}
      </g>
      <g transform="rotate(-6 380 225)">
        ${drawKeyRows(314, 166, 152, 114, 5, 7, '#FFFFFF', pal.accent)}
      </g>
    `;
  }
  // v === 5: Low-Profile siêu mỏng khung nhôm keycap dẹt nổi
  return `
    <rect x="120" y="158" width="360" height="142" rx="14" fill="url(#metalGrad)" stroke="#94A3B8" stroke-width="2.5"/>
    <rect x="132" y="168" width="336" height="122" rx="8" fill="#1E293B"/>
    ${drawKeyRows(140, 174, 320, 110, 5, 14, '#CBD5E1', pal.primary)}
  `;
}

function createProductSvg(product, index = 0) {
  const p = product || {};
  const group = resolveVisualGroup(p);
  const seed = hashSeed(`${p.sku || ''}:${p.name || ''}:${index}`);
  const palIdx = typeof p._paletteIndex === 'number' ? p._paletteIndex : ((seed + index) % PRODUCT_PALETTES.length);
  const pal = PRODUCT_PALETTES[palIdx];
  const variant = typeof p._shapeVariant === 'number' ? p._shapeVariant : (index + (seed % 5));
  const brand = escXml(p.brand || 'TechGear');
  const titleText = escXml(String(p.name || 'TechGear Hardware').split('/')[0].trim().slice(0, 40));
  const skuText = escXml(p.sku || '');

  let shapeSvg = '';
  switch (group) {
    case 'laptop-gaming': shapeSvg = drawLaptopGaming(variant, pal, p.name || ''); break;
    case 'laptop-van-phong': shapeSvg = drawLaptopOffice(variant, pal, p.name || ''); break;
    case 'pc-gaming': shapeSvg = drawPcGaming(variant, pal, p.name || ''); break;
    case 'pc-van-phong': shapeSvg = drawPcOffice(variant, pal, p.name || ''); break;
    case 'cpu': shapeSvg = drawCpu(variant, pal, p.name || ''); break;
    case 'mainboard': shapeSvg = drawMainboard(variant, pal, p.name || ''); break;
    case 'vga': shapeSvg = drawVga(variant, pal, p.name || ''); break;
    case 'ram': shapeSvg = drawRam(variant, pal, p.name || ''); break;
    case 'ssd': shapeSvg = drawSsd(variant, pal, p.name || ''); break;
    case 'man-hinh': shapeSvg = drawMonitor(variant, pal, p.name || ''); break;
    case 'mouse': shapeSvg = drawMouse(variant, pal, p.name || ''); break;
    case 'keyboard': shapeSvg = drawKeyboard(variant, pal); break;
    default: shapeSvg = drawLaptopOffice(variant, pal, p.name || '');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="${pal.bg}"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.primary}"/>
      <stop offset="100%" stop-color="${pal.dark}"/>
    </linearGradient>
    <linearGradient id="metalGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#F8FAFC"/>
      <stop offset="50%" stop-color="#CBD5E1"/>
      <stop offset="100%" stop-color="#94A3B8"/>
    </linearGradient>
  </defs>
  <rect width="600" height="450" fill="url(#bgGrad)"/>
  <circle cx="300" cy="215" r="165" fill="${pal.tint}" fill-opacity="0.55"/>
  <circle cx="300" cy="215" r="115" fill="${pal.light}" fill-opacity="0.16"/>
  <ellipse cx="300" cy="382" rx="175" ry="15" fill="#0F172A" fill-opacity="0.09"/>
  <rect x="24" y="20" width="94" height="26" rx="13" fill="#FFFFFF" stroke="#E2E8F0"/>
  <text x="71" y="37" font-family="sans-serif" font-size="11" font-weight="700" fill="${pal.primary}" text-anchor="middle">TECHGEAR</text>
  <rect x="466" y="20" width="110" height="26" rx="13" fill="${pal.primary}"/>
  <text x="521" y="37" font-family="sans-serif" font-size="11" font-weight="700" fill="#FFFFFF" text-anchor="middle">${brand}</text>
  ${shapeSvg}
  <text x="300" y="416" font-family="sans-serif" font-size="13" font-weight="700" fill="#0F172A" text-anchor="middle">${titleText}</text>
  <text x="300" y="434" font-family="monospace" font-size="11" font-weight="600" fill="#64748B" text-anchor="middle">${skuText}</text>
</svg>`;
}

function createProductDataUri(product, index = 0) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(createProductSvg(product, index));
}

// Reusable SVG placeholder generator for rock-solid image display
function createTechPlaceholder(label, subtitle, color = '#2563EB') {
  const safeColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#2563EB';
  const matchedPalIdx = PRODUCT_PALETTES.findIndex(pl => pl.primary.toLowerCase() === safeColor.toLowerCase());
  return createProductDataUri({
    name: label || 'TechGear Hardware',
    brand: subtitle ? String(subtitle).split('•')[0].trim().slice(0, 14) : 'TechGear',
    sku: subtitle || 'GENUINE HARDWARE',
    _paletteIndex: matchedPalIdx >= 0 ? matchedPalIdx : undefined
  }, hashSeed(label));
}

const ProductVisuals = {
  createProductSvg,
  createProductDataUri,
  createTechPlaceholder,
  PRODUCT_PALETTES,
  resolveVisualGroup
};

if (typeof window !== 'undefined') {
  window.ProductVisuals = ProductVisuals;
  window.createTechPlaceholder = createTechPlaceholder;
}

const INITIAL_PRODUCTS = [
  {
    id: 'prod-01',
    sku: 'LAP-ASUS-G16',
    name: 'Laptop Gaming ASUS ROG Strix G16 G614JVR Core i9 14900HX / RTX 4070 8GB / 32GB RAM / 1TB SSD',
    brand: 'ASUS',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 49990000,
    originalPrice: 54990000,
    discountPercent: 9,
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS ROG Strix G16', 'Intel Core i9 14900HX • RTX 4070'),
    gallery: [
      'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 12,
    rating: 4.9,
    reviewCount: 42,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'ASUS ROG Strix G16 là cỗ máy chiến game đỉnh cao thế hệ mới. Trang bị vi xử lý Intel Core i9 thế hệ 14 mới nhất cùng card đồ họa NVIDIA GeForce RTX 4070, tản nhiệt 3 quạt thông minh ROG Intelligent Cooling giúp cỗ máy vận hành ổn định tối đa dưới mọi mức tải nặng.',
    specs: {
      'CPU': 'Intel Core i9-14900HX (24 nhân, 32 luồng, Turbo up to 5.8 GHz)',
      'RAM': '32GB DDR5 5600MHz (2x16GB, nâng cấp max 64GB)',
      'Ổ cứng': '1TB PCIe 4.0 NVMe M.2 SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4070 8GB GDDR6 (140W TGP)',
      'Màn hình': '16" QHD+ (2560x1600) 240Hz, 100% DCI-P3, ROG Nebula Display',
      'Trọng lượng': '2.5 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-02',
    sku: 'LAP-APPLE-MBA15',
    name: 'Apple MacBook Air 15 inch M2 2023 (16GB RAM / 512GB SSD / Midnight)',
    brand: 'Apple',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 35490000,
    originalPrice: 38990000,
    discountPercent: 9,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MacBook Air 15 M2', 'Apple M2 Chip • 16GB • 512GB'),
    gallery: [
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 18,
    rating: 4.8,
    reviewCount: 56,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'MacBook Air 15 inch với chip M2 mang lại sự cân bằng hoàn hảo giữa màn hình Liquid Retina rộng lớn và thiết kế siêu mỏng nhẹ. Thời lượng pin cực khủng lên tới 18 giờ liên tục, vận hành hoàn toàn không cần quạt tản nhiệt yên tĩnh tuyệt đối.',
    specs: {
      'CPU': 'Apple M2 Chip (8 nhân CPU với 4 nhân hiệu năng & 4 nhân tiết kiệm điện)',
      'RAM': '16GB Unified Memory',
      'Ổ cứng': '512GB SSD siêu tốc',
      'Card đồ họa (GPU)': '10 nhân GPU',
      'Màn hình': '15.3 inch Liquid Retina (2880 x 1864), 500 nits, dải màu P3',
      'Trọng lượng': '1.51 kg',
      'Hệ điều hành': 'macOS Sequoia mới nhất',
      'Bảo hành': '12 tháng chính hãng Apple Care'
    }
  },
  {
    id: 'prod-03',
    sku: 'LAP-DELL-INSP14',
    name: 'Laptop Dell Inspiron 14 5440 Core 5 120U / 16GB RAM / 512GB SSD / 14 inch FHD+ IPS',
    brand: 'Dell',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 16990000,
    originalPrice: 18990000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Dell Inspiron 14 5440', 'Intel Core 5 120U • 16GB • 512GB'),
    gallery: [
      'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 24,
    rating: 4.7,
    reviewCount: 31,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Dell Inspiron 14 5440 được chế tác từ hợp kim nhôm sang trọng, thiết kế viền mỏng tối ưu diện tích hiển thị. Phục vụ hoàn hảo cho học tập, công việc văn phòng, lập trình và xử lý số liệu đa nhiệm mượt mà.',
    specs: {
      'CPU': 'Intel Core 5 120U (10 nhân, 12 luồng, Turbo up to 5.0 GHz)',
      'RAM': '16GB DDR5 5200MHz',
      'Ổ cứng': '512GB M.2 PCIe NVMe SSD',
      'Card đồ họa (GPU)': 'Intel Graphics',
      'Màn hình': '14.0 inch FHD+ (1920x1200) Anti-Glare, ComfortView',
      'Trọng lượng': '1.54 kg',
      'Hệ điều hành': 'Windows 11 Home + Office Home & Student 2021 bản quyền',
      'Bảo hành': '12 tháng tận nơi ProSupport Dell'
    }
  },
  {
    id: 'prod-04',
    sku: 'PC-GAME-RTX4070S',
    name: 'PC Gaming TechGear Ultra i7 14700F / RTX 4070 Super 12GB / 32GB RAM DDR5 / 1TB NVMe / Tản Nước AIO 360',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 38890000,
    originalPrice: 42500000,
    discountPercent: 8,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Gaming Ultra RTX 4070S', 'i7 14700F • 32GB DDR5 • RTX 4070 Super'),
    gallery: [
      'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 7,
    rating: 5.0,
    reviewCount: 19,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Cỗ máy PC Gaming lắp ráp chuyên nghiệp từ linh kiện tuyển chọn hàng đầu. Đáp ứng chiến mượt mà mọi tựa game AAA ở độ phân giải 2K, 4K cùng các tác vụ đồ họa 3D Render, dựng video chuyên nghiệp.',
    specs: {
      'CPU': 'Intel Core i7-14700F (20 nhân, 28 luồng, up to 5.4 GHz)',
      'Tản nhiệt': 'Tản nhiệt nước AIO Deepcool LT720 360mm RGB',
      'Mainboard': 'MSI B760M GAMING PLUS WIFI DDR5',
      'RAM': '32GB (2x16GB) Corsair Vengeance RGB DDR5 6000MHz',
      'Ổ cứng': '1TB SSD Samsung 980 PCIe 3.0 NVMe M.2',
      'Card đồ họa (GPU)': 'Gigabyte GeForce RTX 4070 Super EAGLE OC 12GB GDDR6X',
      'Nguồn (PSU)': 'Corsair RM750e 750W 80 Plus Gold ATX 3.0',
      'Vỏ case': 'NZXT H6 Flow RGB White kính cường lực',
      'Bảo hành': '36 tháng chính hãng từng linh kiện'
    }
  },
  {
    id: 'prod-05',
    sku: 'PC-OFFICE-I5',
    name: 'PC Văn Phòng Pro Core i5 13400 / 16GB RAM / 512GB SSD NVMe / Nguồn CST 500W',
    brand: 'TechGear',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 9890000,
    originalPrice: 11500000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Văn Phòng Pro i5', 'Core i5 13400 • 16GB • 512GB SSD'),
    gallery: [
      'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 15,
    rating: 4.6,
    reviewCount: 28,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Bộ máy tính bàn văn phòng thiết kế tinh gọn, bền bỉ và tiết kiệm điện năng. Khởi động máy chỉ trong 5 giây, xử lý dữ liệu Excel hàng trăm nghìn dòng và phần mềm kế toán mượt mà.',
    specs: {
      'CPU': 'Intel Core i5-13400 (10 nhân, 16 luồng, Turbo up to 4.6 GHz)',
      'Mainboard': 'ASUS PRIME H610M-K D4',
      'RAM': '16GB Kingston Fury Beast DDR4 3200MHz',
      'Ổ cứng': '512GB Kingston NV2 PCIe 4.0 NVMe SSD',
      'Card đồ họa (GPU)': 'Intel UHD Graphics 730 tích hợp',
      'Nguồn (PSU)': 'Xigmatek X-Power III 500W',
      'Vỏ case': 'Xigmatek XAS-22 Mini Tower thanh lịch',
      'Bảo hành': '36 tháng 1 đổi 1 trong 30 ngày'
    }
  },
  {
    id: 'prod-06',
    sku: 'VGA-RTX4080S-ROG',
    name: 'Card Màn Hình ASUS ROG Strix GeForce RTX 4080 SUPER 16GB GDDR6X OC Edition',
    brand: 'ASUS',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 32990000,
    originalPrice: 35900000,
    discountPercent: 8,
    image: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS ROG RTX 4080 SUPER', '16GB GDDR6X • DLSS 3.5 • OC Edition'),
    gallery: [
      'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 5,
    rating: 5.0,
    reviewCount: 14,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'ASUS ROG Strix GeForce RTX 4080 SUPER mang lại một định nghĩa hoàn toàn mới về hiệu năng đồ họa tối thượng. Hệ thống quạt tản nhiệt Axial-tech lớn hơn kết hợp khung kim loại nguyên khối gia cường.',
    specs: {
      'Nhân đồ họa': 'NVIDIA GeForce RTX 4080 SUPER',
      'Bộ nhớ': '16GB GDDR6X 256-bit',
      'Xung nhịp OC': '2670 MHz (OC mode) / 2640 MHz (Default)',
      'Cổng xuất hình': '2x HDMI 2.1a, 3x DisplayPort 1.4a',
      'Nguồn khuyến nghị': '850W (Cổng cấp nguồn 16-pin 12VHPWR)',
      'Kích thước': '357.6 x 149.3 x 70.1 mm (3.5 slot)',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-07',
    sku: 'CPU-INTEL-I9-14900K',
    name: 'Bộ Vi Xử Lý Intel Core i9 14900K (Up to 6.0GHz, 24 Nhân 32 Luồng, 36MB Cache, LGA1700)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 14790000,
    originalPrice: 15990000,
    discountPercent: 8,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Intel Core i9 14900K', '24 Cores • 32 Threads • Up to 6.0 GHz'),
    gallery: [
      'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 9,
    rating: 4.8,
    reviewCount: 22,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bộ vi xử lý hàng đầu dành cho máy tính để bàn từ Intel. Xung nhịp đơn nhân tối đa chạm mốc 6.0GHz cho trải nghiệm gaming và render nặng không một chút độ trễ.',
    specs: {
      'Số nhân / Số luồng': '24 nhân (8 P-Core + 16 E-Core) / 32 luồng',
      'Xung nhịp Turbo tối đa': '6.0 GHz (Intel Thermal Velocity Boost)',
      'Bộ nhớ đệm (Cache)': '36MB Intel Smart Cache',
      'Socket': 'LGA 1700 (Tương thích Z790, Z690)',
      'Hỗ trợ RAM': 'DDR5 5600 MT/s, DDR4 3200 MT/s',
      'Điện năng tiêu thụ (TDP)': '125W (Cơ bản) / 253W (Turbo tối đa)',
      'Bảo hành': '36 tháng chính hãng Intel Box'
    }
  },
  {
    id: 'prod-08',
    sku: 'CPU-AMD-R7-7800X3D',
    name: 'Bộ Vi Xử Lý AMD Ryzen 7 7800X3D (Up to 5.0GHz, 8 Nhân 16 Luồng, 96MB V-Cache, AM5)',
    brand: 'AMD',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 10490000,
    originalPrice: 11990000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('AMD Ryzen 7 7800X3D', 'V-Cache Gaming King • 8 Cores • 16 Threads'),
    gallery: [
      'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 14,
    rating: 4.9,
    reviewCount: 37,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Ông vua hiệu năng chơi game thế giới thực. Trang bị công nghệ 3D V-Cache độc quyền của AMD nâng bộ nhớ đệm lên tới 104MB, tối ưu mức FPS vượt trội trong hầu hết các tựa game esports và AAA.',
    specs: {
      'Số nhân / Số luồng': '8 nhân / 16 luồng',
      'Xung nhịp': '4.2 GHz (Base) / 5.0 GHz (Boost)',
      'Bộ nhớ đệm L3': '96MB 3D V-Cache (Tổng Cache 104MB)',
      'Socket': 'AM5 (Tương thích bo mạch chủ dòng X670, B650)',
      'Hỗ trợ RAM': 'DDR5 kênh đôi',
      'Điện năng tiêu thụ (TDP)': '120W',
      'Bảo hành': '36 tháng chính hãng AMD Box'
    }
  },
  {
    id: 'prod-09',
    sku: 'MON-LG-27GR75Q',
    name: 'Màn Hình Gaming LG UltraGear 27GR75Q-B 27 inch 2K QHD IPS 165Hz 1ms sRGB 99%',
    brand: 'LG',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 5790000,
    originalPrice: 6990000,
    discountPercent: 17,
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('LG UltraGear 27GR75Q', '27" 2K QHD • 165Hz 1ms • IPS sRGB 99%'),
    gallery: [
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 20,
    rating: 4.8,
    reviewCount: 45,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'Màn hình máy tính gaming 27 inch chuẩn tỉ lệ vàng. Tấm nền IPS cho góc nhìn rộng và màu sắc trung thực sRGB 99%, tần số quét 165Hz cùng thời gian phản hồi 1ms siêu tốc tương thích NVIDIA G-SYNC và AMD FreeSync Premium.',
    specs: {
      'Kích thước': '27 inch phẳng',
      'Độ phân giải': 'QHD 2K (2560 x 1440)',
      'Tấm nền': 'IPS góc nhìn 178/178 độ',
      'Tần số quét': '165Hz',
      'Thời gian phản hồi': '1ms (GtG at Faster)',
      'Độ phủ màu': 'sRGB 99% (CIE1931), hỗ trợ HDR10',
      'Cổng kết nối': '2x HDMI 2.0, 1x DisplayPort 1.4, Jack tai nghe 3.5mm',
      'Bảo hành': '24 tháng chính hãng LG Việt Nam'
    }
  },
  {
    id: 'prod-10',
    sku: 'MON-DELL-U2424H',
    name: 'Màn Hình Dell UltraSharp U2424H 23.8 inch FHD IPS 120Hz Chuyên Đồ Họa & Văn Phòng',
    brand: 'Dell',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 5490000,
    originalPrice: 6200000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Dell UltraSharp U2424H', '23.8" FHD IPS • 120Hz • 100% sRGB 85% DCI-P3'),
    gallery: [
      'https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 16,
    rating: 4.9,
    reviewCount: 50,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Dòng màn hình chuyên nghiệp UltraSharp đỉnh cao của Dell. Trang bị tần số quét 120Hz mượt mà lần đầu tiên trên màn hình văn phòng, cảm biến ánh sáng tự điều chỉnh độ sáng bảo vệ mắt người dùng làm việc cả ngày.',
    specs: {
      'Kích thước': '23.8 inch viền siêu mỏng 4 cạnh',
      'Độ phân giải': 'FHD (1920 x 1080) tỉ lệ 16:9',
      'Tấm nền': 'IPS chống chói 3H, 120Hz',
      'Độ chuẩn màu': '100% sRGB, 100% BT.709, 85% DCI-P3 (Delta E < 2)',
      'Chân đế': 'Nâng hạ, xoay dọc 90 độ, xoay trái phải, gập nghiêng',
      'Cổng kết nối': 'DisplayPort 1.4, HDMI, USB-C upstream, USB 3.2 hub',
      'Bảo hành': '36 tháng 1 đổi 1 tận nơi Dell Premium Panel Exchange'
    }
  },
  {
    id: 'prod-11',
    sku: 'RAM-KINGSTON-32GB-DDR5',
    name: 'RAM Desktop Kingston Fury Beast RGB 32GB (2x16GB) DDR5 6000MHz CL36',
    brand: 'Kingston',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 2990000,
    originalPrice: 3450000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Kingston Fury Beast RGB', '32GB (2x16GB) • DDR5 6000MHz • RGB Lighting'),
    gallery: [
      'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 28,
    rating: 4.8,
    reviewCount: 33,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Cặp RAM DDR5 hiệu năng cao kết hợp dải LED RGB tùy biến bắt mắt. Hỗ trợ đầy đủ Intel XMP 3.0 và AMD EXPO giúp ép xung tự động dễ dàng bằng một cú nhấp chuột trong BIOS.',
    specs: {
      'Dung lượng': '32GB (Kit 2x16GB)',
      'Chuẩn RAM': 'DDR5 Desktop',
      'Tốc độ Bus': '6000 MHz',
      'Độ trễ CAS (Latency)': 'CL36-38-38',
      'Điện áp': '1.35V',
      'Tản nhiệt & LED': 'Tản nhiệt nhôm đen cao cấp, LED RGB đồng bộ',
      'Bảo hành': '36 tháng chính hãng Viễn Sơn / SPC'
    }
  },
  {
    id: 'prod-12',
    sku: 'SSD-SAMSUNG-990PRO-1TB',
    name: 'Ổ Cứng SSD Samsung 990 Pro 1TB M.2 PCIe 4.0 NVMe (Đọc 7450MB/s - Ghi 6900MB/s)',
    brand: 'Samsung',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 2790000,
    originalPrice: 3190000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Samsung 990 Pro 1TB', 'PCIe 4.0 NVMe • Đọc 7450MB/s • Ghi 6900MB/s'),
    gallery: [
      'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 22,
    rating: 5.0,
    reviewCount: 68,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'SSD chuẩn PCIe Gen 4.0 nhanh nhất thế giới của Samsung. Tốc độ đọc lên tới 7450 MB/s, quản lý nhiệt lượng thông minh bằng lớp phủ niken và thuật toán Dynamic Thermal Guard độc quyền.',
    specs: {
      'Dung lượng': '1TB',
      'Chuẩn kết nối': 'PCIe Gen 4.0 x4, NVMe 2.0',
      'Kích thước': 'M.2 2280',
      'Tốc độ đọc tuần tự': 'Lên tới 7,450 MB/s',
      'Tốc độ ghi tuần tự': 'Lên tới 6,900 MB/s',
      'Độ bền ghi (TBW)': '600 TBW',
      'Bảo hành': '60 tháng chính hãng Samsung'
    }
  },
  {
    id: 'prod-13',
    sku: 'GEAR-KEY-OG87',
    name: 'Bàn Phím Cơ Không Dây FL-Esports OG87 Retro White TKL 3 Mode / Kailh Box Jellyfish Switch',
    brand: 'FL-Esports',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 1890000,
    originalPrice: 2200000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('FL-Esports OG87 Retro', 'Wireless 3-Mode • Gasket Mount • Hot-swap'),
    gallery: [
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 19,
    rating: 4.9,
    reviewCount: 29,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Bàn phím cơ thiết kế phong cách hoài cổ Retro thập niên 90. Cấu trúc Gasket Mount lót đầy đủ foam tiêu âm cho âm thanh gõ đầm ấm, êm ái, kết nối 3 chế độ Bluetooth 5.0 / Wireless 2.4Ghz / Type-C.',
    specs: {
      'Bố cục phím': 'Tenkeyless 87 phím gọn gàng',
      'Kết nối': '3 Chế độ: Type-C, Bluetooth 5.0, Wireless 2.4GHz',
      'Switch': 'Kailh Box Ice Jellyfish (Pre-lubed mượt mà)',
      'Keycap': 'PBT Double-shot độ bền vĩnh cửu không bóng',
      'Hotswap': 'Mạch xuôi 5-pin hotswap mọi loại switch',
      'Pin': 'Dung lượng 4000mAh dùng 3-4 tuần',
      'Bảo hành': '12 tháng chính hãng'
    }
  },
  {
    id: 'prod-14',
    sku: 'GEAR-MOUSE-G502X',
    name: 'Chuột Gaming Không Dây Logitech G502 X PLUS Wireless LIGHTSPEED RGB Hero 25K',
    brand: 'Logitech',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2990000,
    originalPrice: 3490000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Logitech G502 X PLUS', 'LIGHTSPEED • Hero 25K • Lightforce Switch'),
    gallery: [
      'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 25,
    rating: 4.8,
    reviewCount: 52,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'Phiên bản cải tiến thế hệ mới của huyền thoại chuột gaming G502. Trang bị switch quang cơ học lai LIGHTFORCE đầu tiên, cảm biến Hero 25K chuẩn xác đến từng micromet và công nghệ LIGHTSYNC RGB 8 vùng.',
    specs: {
      'Cảm biến': 'HERO 25K (100 - 25,600 DPI, không gia tốc)',
      'Switch': 'Quang - Cơ học LIGHTFORCE siêu bền',
      'Kết nối': 'Không dây LIGHTSPEED và cáp sạc USB-C',
      'Trọng lượng': '106 gram cân đối hoàn hảo',
      'Số nút bấm': '13 nút có thể lập trình macro qua G-HUB',
      'Thời lượng pin': 'Lên tới 120 giờ liên tục (37 giờ khi bật RGB)',
      'Bảo hành': '24 tháng chính hãng Digiworld / Synnex FPT'
    }
  },
  {
    id: 'prod-15',
    sku: 'LAP-ACER-HELIOS16',
    name: 'Laptop Gaming Acer Predator Helios 16 PH16-71 Core i7 13700HX / RTX 4060 8GB / 16GB / 512GB / 165Hz',
    brand: 'Acer',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 36990000,
    originalPrice: 41990000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Acer Predator Helios 16', 'i7 13700HX • RTX 4060 140W • 165Hz 2K'),
    gallery: [
      'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 8,
    rating: 4.7,
    reviewCount: 20,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Predator Helios 16 trang bị công nghệ tản nhiệt quạt kim loại 3D AeroBlade thế hệ thứ 5 và keo tản nhiệt kim loại lỏng trên CPU, mang lại hiệu năng ổn định vượt bậc cho game thủ chuyên nghiệp.',
    specs: {
      'CPU': 'Intel Core i7-13700HX (16 nhân, 24 luồng, up to 5.0 GHz)',
      'RAM': '16GB DDR5 4800MHz (Nâng cấp tối đa 32GB)',
      'Ổ cứng': '512GB PCIe NVMe SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6 (140W max TGP)',
      'Màn hình': '16" WQXGA (2560x1600) IPS 165Hz, 100% sRGB, 500 nits',
      'Bảo hành': '12 tháng bảo hành nhanh 3S1 của Acer'
    }
  },
  {
    id: 'prod-16',
    sku: 'VGA-ASUS-4060TI',
    name: 'Card Màn Hình ASUS Dual GeForce RTX 4060 Ti EVO OC Edition 8GB GDDR6',
    brand: 'ASUS',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 10990000,
    originalPrice: 12490000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS Dual RTX 4060 Ti', '8GB GDDR6 • Dual Fan Axial-tech • DLSS 3'),
    gallery: [
      'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'
    ],
    stock: 17,
    rating: 4.6,
    reviewCount: 25,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Chiếc card đồ họa quốc dân thế hệ RTX 40 Series với thiết kế 2 quạt gọn gàng dễ lắp đặt trong mọi thùng máy. Kiến trúc Ada Lovelace tiết kiệm điện và hỗ trợ đầy đủ công nghệ DLSS 3 nhân khung hình bằng AI.',
    specs: {
      'Nhân đồ họa': 'NVIDIA GeForce RTX 4060 Ti',
      'Bộ nhớ': '8GB GDDR6 128-bit',
      'Cổng giao tiếp': 'PCI Express 4.0 x8',
      'Cổng xuất hình': '1x HDMI 2.1a, 3x DisplayPort 1.4a',
      'Nguồn khuyến nghị': '650W (1 đầu cấp nguồn 8-pin)',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-17',
    sku: 'LAP-ACER-A315',
    name: 'Laptop Acer Aspire 3 A315-59 Intel Core i3-1215U / 8GB RAM / 512GB SSD / 15.6 inch FHD',
    brand: 'Acer',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 10490000,
    originalPrice: 11990000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Acer Aspire 3 A315', 'Intel Core i3-1215U • 8GB • 512GB SSD'),
    gallery: ['https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80'],
    stock: 30,
    rating: 4.5,
    reviewCount: 48,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Laptop văn phòng và học tập giá tốt với màn hình lớn 15.6 inch Full HD chống chói, bàn phím số tiện lợi cho sinh viên, nhân viên văn phòng và kế toán.',
    specs: {
      'CPU': 'Intel Core i3-1215U (6 nhân, 8 luồng, Turbo up to 4.4 GHz)',
      'RAM': '8GB DDR4 3200MHz (2 khe nâng cấp tối đa 32GB)',
      'Ổ cứng': '512GB PCIe NVMe SSD',
      'Card đồ họa (GPU)': 'Intel UHD Graphics',
      'Màn hình': '15.6 inch FHD (1920x1080) Acer ComfyView chống chói',
      'Trọng lượng': '1.7 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '12 tháng chính hãng Acer Việt Nam'
    }
  },
  {
    id: 'prod-18',
    sku: 'LAP-ASUS-VIVO15',
    name: 'Laptop ASUS Vivobook 15 OLED A1505VA Core i5-13500H / 16GB RAM / 512GB SSD / 15.6 inch OLED',
    brand: 'ASUS',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 14490000,
    originalPrice: 16490000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS Vivobook 15 OLED', 'Core i5-13500H • 16GB • Màn OLED'),
    gallery: ['https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=600&q=80'],
    stock: 22,
    rating: 4.8,
    reviewCount: 39,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Sở hữu chip dòng H hiệu năng cao hiếm thấy trong tầm giá 14 triệu cùng màn hình OLED 100% DCI-P3 siêu rực rỡ, lý tưởng cho văn phòng, code và chỉnh sửa ảnh.',
    specs: {
      'CPU': 'Intel Core i5-13500H (12 nhân, 16 luồng, Turbo up to 4.7 GHz)',
      'RAM': '16GB DDR4 3200MHz',
      'Ổ cứng': '512GB M.2 NVMe PCIe 4.0 SSD',
      'Card đồ họa (GPU)': 'Intel Iris Xe Graphics',
      'Màn hình': '15.6 inch FHD OLED (1920x1080), 600 nits, 100% DCI-P3',
      'Trọng lượng': '1.7 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-19',
    sku: 'LAP-LENOVO-SLIM5',
    name: 'Laptop Lenovo IdeaPad Slim 5 14IMH9 Core Ultra 5 125H / 16GB RAM / 512GB SSD / 14 inch OLED',
    brand: 'Lenovo',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 20990000,
    originalPrice: 23490000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Lenovo IdeaPad Slim 5', 'Core Ultra 5 125H • 16GB • 14" OLED'),
    gallery: ['https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=600&q=80'],
    stock: 16,
    rating: 4.8,
    reviewCount: 27,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Laptop AI thế hệ mới trang bị Intel Core Ultra 5 tích hợp nhân NPU, vỏ kim loại siêu bền chuẩn quân đội và màn hình OLED sắc nét trong thân máy chỉ 1.46 kg.',
    specs: {
      'CPU': 'Intel Core Ultra 5 125H (14 nhân, 18 luồng, tích hợp AI Boost NPU)',
      'RAM': '16GB LPDDR5x 7467MHz',
      'Ổ cứng': '512GB SSD M.2 PCIe 4.0 NVMe',
      'Card đồ họa (GPU)': 'Intel Arc Graphics tích hợp',
      'Màn hình': '14 inch WUXGA (1920x1200) OLED, 400 nits, 100% DCI-P3',
      'Trọng lượng': '1.46 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '24 tháng Premium Care Lenovo'
    }
  },
  {
    id: 'prod-20',
    sku: 'LAP-HP-ENVY14',
    name: 'Laptop HP Envy x360 14 Cảm Ứng Xoay Gập 360° Ryzen 7 8840HS / 16GB RAM / 1TB SSD',
    brand: 'HP',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 27490000,
    originalPrice: 30990000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('HP Envy x360 14', 'Ryzen 7 8840HS • Cảm Ứng 360° • 1TB SSD'),
    gallery: ['https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=600&q=80'],
    stock: 11,
    rating: 4.9,
    reviewCount: 18,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Mẫu ultrabook 2-in-1 cao cấp dành cho doanh nhân và nhà sáng tạo nội dung với bản lề xoay gập 360 độ, màn hình cảm ứng kính cường lực và SSD 1TB rộng rãi.',
    specs: {
      'CPU': 'AMD Ryzen 7 8840HS (8 nhân, 16 luồng, up to 5.1 GHz, Ryzen AI)',
      'RAM': '16GB LPDDR5 6400MHz',
      'Ổ cứng': '1TB PCIe Gen4 NVMe M.2 SSD',
      'Card đồ họa (GPU)': 'AMD Radeon 780M Graphics',
      'Màn hình': '14 inch 2.8K (2880x1800) OLED Cảm ứng, 120Hz, 100% DCI-P3',
      'Trọng lượng': '1.39 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '12 tháng chính hãng HP Việt Nam'
    }
  },
  {
    id: 'prod-21',
    sku: 'LAP-APPLE-MBP14-M3',
    name: 'Apple MacBook Pro 14 inch M3 Pro (18GB RAM / 512GB SSD / Space Black)',
    brand: 'Apple',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 44990000,
    originalPrice: 49990000,
    discountPercent: 10,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MacBook Pro 14 M3 Pro', '18GB RAM • 512GB SSD • Liquid Retina XDR'),
    gallery: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80'],
    stock: 9,
    rating: 5.0,
    reviewCount: 34,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Cỗ máy làm việc di động đỉnh cao cho lập trình viên, dựng phim 4K ProRes và thiết kế chuyên nghiệp với màn hình Liquid Retina XDR 120Hz siêu sáng 1600 nits.',
    specs: {
      'CPU': 'Apple M3 Pro (11 nhân CPU)',
      'RAM': '18GB Unified Memory',
      'Ổ cứng': '512GB SSD NVMe siêu tốc',
      'Card đồ họa (GPU)': '14 nhân GPU hỗ trợ Ray Tracing phần cứng',
      'Màn hình': '14.2 inch Liquid Retina XDR (3024x1964) ProMotion 120Hz',
      'Trọng lượng': '1.61 kg',
      'Hệ điều hành': 'macOS Sequoia',
      'Bảo hành': '12 tháng chính hãng Apple Việt Nam'
    }
  },
  {
    id: 'prod-22',
    sku: 'LAP-MSI-THIN15',
    name: 'Laptop Gaming MSI Thin 15 B12UC Core i5-12450H / RTX 3050 4GB / 16GB RAM / 512GB SSD / 144Hz',
    brand: 'MSI',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 17990000,
    originalPrice: 20490000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MSI Thin 15 B12UC', 'Core i5-12450H • RTX 3050 • 144Hz'),
    gallery: ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80'],
    stock: 21,
    rating: 4.6,
    reviewCount: 44,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Laptop gaming phân khúc phổ thông gọn nhẹ chỉ 1.86kg, dễ dàng mang đi học lẫn chiến mượt các tựa game eSports như Valorant, LOL, CS2, GTA V.',
    specs: {
      'CPU': 'Intel Core i5-12450H (8 nhân, 12 luồng, up to 4.4 GHz)',
      'RAM': '16GB DDR4 3200MHz (2x8GB)',
      'Ổ cứng': '512GB NVMe PCIe Gen4 SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 3050 4GB GDDR6',
      'Màn hình': '15.6 inch FHD (1920x1080) IPS 144Hz',
      'Trọng lượng': '1.86 kg',
      'Hệ điều hành': 'Windows 11 Home',
      'Bảo hành': '24 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-23',
    sku: 'LAP-LENOVO-LOQ15',
    name: 'Laptop Gaming Lenovo LOQ 15IAX9 Core i5-12450HX / RTX 4050 6GB / 16GB DDR5 / 512GB SSD / 144Hz',
    brand: 'Lenovo',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 23990000,
    originalPrice: 26990000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Lenovo LOQ 15IAX9', 'i5-12450HX • RTX 4050 6GB • 100% sRGB'),
    gallery: ['https://images.unsplash.com/photo-1593642632823-8f785ba67e45?auto=format&fit=crop&w=600&q=80'],
    stock: 18,
    rating: 4.8,
    reviewCount: 35,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Chiếc laptop gaming tầm trung được ưa chuộng nhất với chip HX hiệu năng cao, RTX 4050 hỗ trợ DLSS 3 và màn hình chuẩn màu 100% sRGB hiếm có trong tầm giá.',
    specs: {
      'CPU': 'Intel Core i5-12450HX (8 nhân, 12 luồng, up to 4.4 GHz)',
      'RAM': '16GB DDR5 4800MHz (nâng cấp tối đa 32GB)',
      'Ổ cứng': '512GB SSD M.2 PCIe 4.0 NVMe',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4050 6GB GDDR6 (105W TGP)',
      'Màn hình': '15.6 inch FHD IPS 144Hz, 100% sRGB, G-SYNC',
      'Trọng lượng': '2.38 kg',
      'Hệ điều hành': 'Windows 11 Home',
      'Bảo hành': '24 tháng chính hãng Lenovo'
    }
  },
  {
    id: 'prod-24',
    sku: 'LAP-ASUS-TUF-A15',
    name: 'Laptop Gaming ASUS TUF Gaming A15 FA507NV Ryzen 7 7735HS / RTX 4060 8GB / 16GB DDR5 / 512GB / 144Hz',
    brand: 'ASUS',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 28990000,
    originalPrice: 32990000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS TUF Gaming A15', 'Ryzen 7 7735HS • RTX 4060 140W • 144Hz'),
    gallery: ['https://images.unsplash.com/photo-1541807084-5c52b6b3adef?auto=format&fit=crop&w=600&q=80'],
    stock: 15,
    rating: 4.9,
    reviewCount: 41,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Laptop gaming bền bỉ chuẩn quân đội MIL-STD-810H trang bị RTX 4060 TGP tối đa 140W cùng MUX Switch, pin 90Wh cho thời lượng sử dụng ấn tượng.',
    specs: {
      'CPU': 'AMD Ryzen 7 7735HS (8 nhân, 16 luồng, Turbo up to 4.75 GHz)',
      'RAM': '16GB DDR5 4800MHz (2 khe, max 32GB)',
      'Ổ cứng': '512GB PCIe 4.0 NVMe M.2 SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6 (140W TGP, MUX Switch)',
      'Màn hình': '15.6 inch FHD IPS 144Hz, 100% sRGB, G-SYNC',
      'Trọng lượng': '2.2 kg',
      'Hệ điều hành': 'Windows 11 Home',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-25',
    sku: 'LAP-HP-VICTUS16',
    name: 'Laptop Gaming HP Victus 16 R0127TX Core i7-13700H / RTX 4060 8GB / 32GB DDR5 / 1TB SSD / 165Hz',
    brand: 'HP',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 32490000,
    originalPrice: 35990000,
    discountPercent: 10,
    image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('HP Victus 16', 'Core i7-13700H • 32GB RAM • RTX 4060'),
    gallery: ['https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80'],
    stock: 10,
    rating: 4.7,
    reviewCount: 19,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Thiết kế thanh lịch phù hợp cả đi làm lẫn chơi game nặng. Đã nâng sẵn 32GB RAM DDR5 và 1TB SSD tốc độ cao, không cần nâng cấp thêm khi mua về.',
    specs: {
      'CPU': 'Intel Core i7-13700H (14 nhân, 20 luồng, Turbo up to 5.0 GHz)',
      'RAM': '32GB DDR5 5200MHz (2x16GB)',
      'Ổ cứng': '1TB PCIe Gen4 NVMe M.2 SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6',
      'Màn hình': '16.1 inch FHD (1920x1080) IPS 165Hz, 100% sRGB, 300 nits',
      'Trọng lượng': '2.33 kg',
      'Hệ điều hành': 'Windows 11 Home',
      'Bảo hành': '12 tháng chính hãng HP'
    }
  },
  {
    id: 'prod-26',
    sku: 'LAP-MSI-RAIDER-GE78',
    name: 'Laptop Gaming MSI Raider GE78 HX Core i9-14900HX / RTX 4080 12GB / 64GB DDR5 / 2TB SSD / 240Hz',
    brand: 'MSI',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 67990000,
    originalPrice: 74990000,
    discountPercent: 9,
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MSI Raider GE78 HX', 'i9-14900HX • RTX 4080 12GB • 64GB DDR5'),
    gallery: ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80'],
    stock: 4,
    rating: 5.0,
    reviewCount: 11,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Siêu laptop flagship thay thế máy trạm để bàn. Kết hợp Core i9-14900HX, RTX 4080 175W, 64GB RAM DDR5 và hệ thống tản nhiệt Cooler Boost 5 với thanh LED Mystic Light ấn tượng.',
    specs: {
      'CPU': 'Intel Core i9-14900HX (24 nhân, 32 luồng, up to 5.8 GHz)',
      'RAM': '64GB DDR5 5600MHz (2x32GB)',
      'Ổ cứng': '2TB NVMe PCIe Gen4 SSD',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4080 12GB GDDR6 (175W Max Power)',
      'Màn hình': '17 inch QHD+ (2560x1600) IPS 240Hz, 100% DCI-P3',
      'Trọng lượng': '3.1 kg',
      'Hệ điều hành': 'Windows 11 Home bản quyền',
      'Bảo hành': '24 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-27',
    sku: 'PC-OFFICE-I3',
    name: 'PC Văn Phòng Eco Intel Core i3-12100 / 8GB RAM / 256GB SSD NVMe / Nguồn 400W',
    brand: 'TechGear',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 6290000,
    originalPrice: 7290000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Văn Phòng Eco i3', 'Core i3-12100 • 8GB RAM • 256GB NVMe'),
    gallery: ['https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80'],
    stock: 25,
    rating: 4.6,
    reviewCount: 34,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bộ PC văn phòng tiết kiệm tối ưu chi phí cho cửa hàng, quầy thu ngân, kế toán và học sinh học trực tuyến. Hoạt động êm ái, bền bỉ liên tục 24/7.',
    specs: {
      'CPU': 'Intel Core i3-12100 (4 nhân, 8 luồng, up to 4.3 GHz)',
      'Mainboard': 'ASUS PRIME H610M-K D4',
      'RAM': '8GB DDR4 3200MHz',
      'Ổ cứng': '256GB SSD M.2 PCIe NVMe',
      'Card đồ họa (GPU)': 'Intel UHD Graphics 730',
      'Nguồn (PSU)': '400W Công suất thực',
      'Vỏ case': 'Mini Tower nhỏ gọn chống bụi',
      'Bảo hành': '36 tháng chính hãng từng linh kiện'
    }
  },
  {
    id: 'prod-28',
    sku: 'PC-OFFICE-R5',
    name: 'PC Văn Phòng Ryzen 5 5600G / 16GB RAM / 512GB SSD NVMe / Đồ họa Radeon Vega 7',
    brand: 'TechGear',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 7990000,
    originalPrice: 9190000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Văn Phòng Ryzen 5', 'Ryzen 5 5600G • 16GB • 512GB NVMe'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 20,
    rating: 4.8,
    reviewCount: 29,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Cấu hình văn phòng đa năng với APU Ryzen 5 5600G tích hợp nhân đồ họa Radeon Vega 7 mạnh mẽ, xử lý tốt bảng tính lớn, Canva/Photoshop nhẹ và giải trí game eSports.',
    specs: {
      'CPU': 'AMD Ryzen 5 5600G (6 nhân, 12 luồng, up to 4.4 GHz)',
      'Mainboard': 'MSI A520M-A PRO',
      'RAM': '16GB (2x8GB) DDR4 3200MHz Dual Channel',
      'Ổ cứng': '512GB SSD M.2 PCIe NVMe',
      'Card đồ họa (GPU)': 'Radeon Vega 7 tích hợp',
      'Nguồn (PSU)': '450W 80 Plus',
      'Vỏ case': 'Micro-ATX tối giản',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-29',
    sku: 'PC-OFFICE-DELL-OPTIPLEX',
    name: 'PC Đồng Bộ Dell OptiPlex 7010 SFF Core i5-13500 / 16GB RAM / 512GB SSD / Windows 11 Pro',
    brand: 'Dell',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 13490000,
    originalPrice: 14990000,
    discountPercent: 10,
    image: 'https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Dell OptiPlex 7010 SFF', 'Core i5-13500 • 16GB • Win 11 Pro'),
    gallery: ['https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=600&q=80'],
    stock: 12,
    rating: 4.9,
    reviewCount: 16,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Máy tính đồng bộ doanh nghiệp chuẩn Small Form Factor siêu gọn, độ ổn định cao cấp của Dell, cài sẵn Windows 11 Pro bản quyền phục vụ công ty và cơ quan.',
    specs: {
      'CPU': 'Intel Core i5-13500 (14 nhân, 20 luồng, up to 4.8 GHz)',
      'RAM': '16GB DDR4 3200MHz',
      'Ổ cứng': '512GB M.2 PCIe NVMe SSD',
      'Card đồ họa (GPU)': 'Intel UHD Graphics 770',
      'Hệ điều hành': 'Windows 11 Pro bản quyền theo máy',
      'Kết nối': 'DisplayPort, HDMI, 8x USB, LAN Gigabit',
      'Vỏ case': 'Dell Small Form Factor (SFF)',
      'Bảo hành': '36 tháng tận nơi Dell ProSupport'
    }
  },
  {
    id: 'prod-30',
    sku: 'PC-OFFICE-CREATOR-I7',
    name: 'PC Văn Phòng & Đồ Họa Nhẹ Intel Core i7-13700 / 32GB RAM / 1TB SSD NVMe / Nguồn 550W',
    brand: 'TechGear',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 16490000,
    originalPrice: 18500000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Pro Office Core i7', 'Core i7-13700 • 32GB RAM • 1TB NVMe'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 10,
    rating: 4.8,
    reviewCount: 15,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Dành cho kỹ sư, lập trình viên, phân tích dữ liệu và văn phòng cao cấp cần CPU 16 nhân mạnh mẽ cùng 32GB RAM chạy máy ảo, Docker hoặc xử lý dữ liệu lớn.',
    specs: {
      'CPU': 'Intel Core i7-13700 (16 nhân, 24 luồng, up to 5.2 GHz)',
      'Mainboard': 'MSI PRO B760M-A WIFI DDR4',
      'RAM': '32GB (2x16GB) DDR4 3200MHz',
      'Ổ cứng': '1TB SSD NVMe PCIe Gen4',
      'Card đồ họa (GPU)': 'Intel UHD Graphics 770 (sẵn khe PCIe 4.0 nâng cấp VGA rời)',
      'Nguồn (PSU)': '550W 80 Plus Bronze',
      'Vỏ case': 'Mid Tower kính mờ trang nhã',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-31',
    sku: 'PC-GAME-GTX1660S',
    name: 'PC Gaming TechGear Start i3-12100F / GTX 1660 Super 6GB / 16GB RAM / 512GB NVMe',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 11990000,
    originalPrice: 13990000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Gaming Start 1660S', 'i3-12100F • GTX 1660 Super • 16GB RAM'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 18,
    rating: 4.7,
    reviewCount: 46,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bộ PC Gaming nhập môn tầm giá dưới 12 triệu cân mượt FC Online, LOL, Valorant, CS2 và PUBG ở thiết lập Full HD mượt mà.',
    specs: {
      'CPU': 'Intel Core i3-12100F (4 nhân, 8 luồng, up to 4.3 GHz)',
      'Mainboard': 'ASUS PRIME H610M-K D4',
      'RAM': '16GB (2x8GB) DDR4 3200MHz',
      'Ổ cứng': '512GB SSD M.2 PCIe NVMe',
      'Card đồ họa (GPU)': 'GeForce GTX 1660 Super 6GB GDDR6',
      'Nguồn (PSU)': '550W 80 Plus',
      'Vỏ case': 'Case Gaming kính cường lực 3 fan RGB',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-32',
    sku: 'PC-GAME-RTX4060',
    name: 'PC Gaming TechGear Striker i5-12400F / RTX 4060 8GB / 16GB RAM / 512GB NVMe / Nguồn 650W',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 18990000,
    originalPrice: 21490000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Gaming Striker 4060', 'i5-12400F • RTX 4060 8GB • 16GB RAM'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 14,
    rating: 4.9,
    reviewCount: 53,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Cấu hình PC Gaming quốc dân dưới 20 triệu với Intel Core i5-12400F và RTX 4060 hỗ trợ DLSS 3 Frame Generation, chiến tốt mọi game AAA ở độ phân giải Full HD.',
    specs: {
      'CPU': 'Intel Core i5-12400F (6 nhân, 12 luồng, up to 4.4 GHz)',
      'Tản nhiệt': 'Tản khí tháp 4 ống đồng ARGB',
      'Mainboard': 'MSI PRO B760M-E DDR4',
      'RAM': '16GB (2x8GB) Kingston Fury Beast DDR4 3200MHz',
      'Ổ cứng': '512GB NVMe PCIe 4.0 SSD',
      'Card đồ họa (GPU)': 'ASUS Dual GeForce RTX 4060 OC 8GB GDDR6',
      'Nguồn (PSU)': '650W 80 Plus Bronze',
      'Vỏ case': 'Bể cá kính cường lực 4 fan ARGB',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-33',
    sku: 'PC-GAME-RTX4060TI',
    name: 'PC Gaming TechGear Ryzen 5 7600 / RTX 4060 Ti 8GB / 32GB DDR5 / 1TB NVMe / Wi-Fi 6E',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 26990000,
    originalPrice: 29990000,
    discountPercent: 10,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Gaming AM5 4060Ti', 'Ryzen 5 7600 • 32GB DDR5 • RTX 4060 Ti'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 9,
    rating: 4.8,
    reviewCount: 21,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Xây dựng trên nền tảng AMD AM5 DDR5 mới nhất, sẵn 32GB RAM và SSD 1TB cùng Wi-Fi 6E tích hợp, dễ dàng nâng cấp CPU Ryzen thế hệ tương lai.',
    specs: {
      'CPU': 'AMD Ryzen 5 7600 (6 nhân, 12 luồng, up to 5.1 GHz)',
      'Tản nhiệt': 'Tản khí đôi hiệu năng cao',
      'Mainboard': 'MSI B650M GAMING PLUS WIFI DDR5',
      'RAM': '32GB (2x16GB) DDR5 6000MHz RGB',
      'Ổ cứng': '1TB SSD NVMe PCIe Gen4',
      'Card đồ họa (GPU)': 'ASUS Dual RTX 4060 Ti 8GB GDDR6',
      'Nguồn (PSU)': '650W 80 Plus Bronze',
      'Vỏ case': 'Montech Air 100 ARGB',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-34',
    sku: 'PC-GAME-RTX4080S',
    name: 'PC Gaming TechGear Titan Ryzen 7 7800X3D / RTX 4080 Super 16GB / 32GB DDR5 / 2TB NVMe',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 54990000,
    originalPrice: 59990000,
    discountPercent: 8,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Titan 7800X3D 4080S', '7800X3D • RTX 4080 Super • 32GB DDR5'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 5,
    rating: 5.0,
    reviewCount: 14,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Combo gaming thuần túy mạnh hàng đầu thị trường: Ryzen 7 7800X3D kết hợp RTX 4080 Super 16GB chiến mượt mọi game 4K Ray Tracing và màn hình tần số quét cao.',
    specs: {
      'CPU': 'AMD Ryzen 7 7800X3D (8 nhân, 16 luồng, 96MB 3D V-Cache)',
      'Tản nhiệt': 'Tản nhiệt nước AIO 360mm ARGB',
      'Mainboard': 'ASUS TUF GAMING B650M-PLUS WIFI',
      'RAM': '32GB (2x16GB) DDR5 6000MHz CL30',
      'Ổ cứng': '2TB SSD Samsung 990 Pro PCIe 4.0 NVMe',
      'Card đồ họa (GPU)': 'ASUS ROG Strix GeForce RTX 4080 SUPER 16GB',
      'Nguồn (PSU)': '850W 80 Plus Gold ATX 3.0 PCIe 5.0',
      'Vỏ case': 'Lian Li O11 Dynamic EVO',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-35',
    sku: 'PC-GAME-RTX4090',
    name: 'PC Gaming & AI Workstation TechGear Apex i9-14900K / RTX 4090 24GB / 64GB DDR5 / 2TB NVMe',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 84990000,
    originalPrice: 92000000,
    discountPercent: 8,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('PC Apex RTX 4090 24GB', 'i9-14900K • RTX 4090 • 64GB DDR5'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 3,
    rating: 5.0,
    reviewCount: 8,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Siêu máy tính tối thượng dành cho game thủ 4K/8K, studio dựng phim 3D và huấn luyện mô hình AI cục bộ với 24GB VRAM của RTX 4090 cùng 64GB RAM DDR5.',
    specs: {
      'CPU': 'Intel Core i9-14900K (24 nhân, 32 luồng, up to 6.0 GHz)',
      'Tản nhiệt': 'Tản nhiệt nước AIO 360mm màn hình LCD',
      'Mainboard': 'ASUS ROG STRIX Z790-F GAMING WIFI II',
      'RAM': '64GB (2x32GB) Corsair Dominator Titanium DDR5 6000MHz',
      'Ổ cứng': '2TB SSD Samsung 990 Pro PCIe 4.0 NVMe',
      'Card đồ họa (GPU)': 'GeForce RTX 4090 24GB GDDR6X',
      'Nguồn (PSU)': '1000W 80 Plus Platinum ATX 3.0',
      'Vỏ case': 'NZXT H9 Elite kính cường lực toàn cảnh',
      'Bảo hành': '36 tháng chính hãng tại nhà'
    }
  },
  {
    id: 'prod-36',
    sku: 'MB-ASUS-H610M-K',
    name: 'Mainboard ASUS PRIME H610M-K D4 (LGA 1700 / DDR4 / m-ATX)',
    brand: 'ASUS',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 1990000,
    originalPrice: 2290000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS PRIME H610M-K D4', 'Socket LGA 1700 • DDR4 • PCIe 4.0'),
    gallery: ['https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80'],
    stock: 22,
    rating: 4.7,
    reviewCount: 26,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bo mạch chủ phổ thông bền bỉ chuẩn 5X Protection III của ASUS, tương thích Intel Core Gen 12/13/14 cùng RAM DDR4 tiết kiệm chi phí.',
    specs: {
      'Socket': 'Intel LGA 1700',
      'Chipset': 'Intel H610',
      'Hỗ trợ RAM': '2 khe DDR4 tối đa 64GB (3200MHz)',
      'Khe cắm mở rộng': '1x PCIe 4.0 x16, 1x M.2 NVMe, 4x SATA 6Gb/s',
      'Kích thước': 'Micro-ATX',
      'Bảo hành': '36 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-37',
    sku: 'MB-MSI-B760M-WIFI',
    name: 'Mainboard MSI B760M GAMING PLUS WIFI DDR5 (LGA 1700 / Wi-Fi 6E / 2.5G LAN)',
    brand: 'MSI',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 4190000,
    originalPrice: 4690000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MSI B760M GAMING WIFI', 'LGA 1700 • DDR5 • Wi-Fi 6E • 2.5G LAN'),
    gallery: ['https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80'],
    stock: 15,
    rating: 4.9,
    reviewCount: 31,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Mainboard tầm trung lý tưởng cho cấu hình i5/i7 DDR5 với dàn VRM 12+1+1 phase mạnh mẽ, tích hợp sẵn Wi-Fi 6E và mạng LAN 2.5G tốc độ cao.',
    specs: {
      'Socket': 'Intel LGA 1700 (Gen 12/13/14)',
      'Chipset': 'Intel B760',
      'Hỗ trợ RAM': '4 khe DDR5 tối đa 192GB (hỗ trợ XMP 6800+ MHz)',
      'Lưu trữ': '2x M.2 PCIe 4.0 x4 (có giáp tản nhiệt Shield Frozr)',
      'Kết nối mạng': 'Wi-Fi 6E, Bluetooth 5.3, LAN 2.5Gbps',
      'Kích thước': 'Micro-ATX',
      'Bảo hành': '36 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-38',
    sku: 'MB-ASUS-TUF-B650M',
    name: 'Mainboard ASUS TUF GAMING B650M-PLUS WIFI (AM5 / DDR5 / PCIe 5.0 M.2)',
    brand: 'ASUS',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 4890000,
    originalPrice: 5490000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS TUF B650M-PLUS WIFI', 'Socket AM5 • DDR5 • PCIe 5.0 M.2'),
    gallery: ['https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=600&q=80'],
    stock: 14,
    rating: 4.9,
    reviewCount: 28,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Bo mạch chủ AM5 chuẩn quân đội cho AMD Ryzen 7000/8000/9000 Series, hỗ trợ SSD PCIe 5.0 siêu tốc và cấp nguồn 12+2 DrMOS ổn định cho Ryzen 7 7800X3D.',
    specs: {
      'Socket': 'AMD AM5',
      'Chipset': 'AMD B650',
      'Hỗ trợ RAM': '4 khe DDR5 (EXPO 7600+ MHz OC)',
      'Lưu trữ': '1x M.2 PCIe 5.0 x4 + 1x M.2 PCIe 4.0 x4',
      'Kết nối mạng': 'Wi-Fi 6, LAN Realtek 2.5Gb',
      'Kích thước': 'Micro-ATX',
      'Bảo hành': '36 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-39',
    sku: 'CPU-INTEL-I5-12400F',
    name: 'Bộ Vi Xử Lý Intel Core i5-12400F (6 Nhân 12 Luồng / Up to 4.4GHz / LGA 1700)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 3190000,
    originalPrice: 3690000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Intel Core i5-12400F', '6 Nhân 12 Luồng • Up to 4.4 GHz • LGA 1700'),
    gallery: ['https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80'],
    stock: 26,
    rating: 4.9,
    reviewCount: 74,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'CPU quốc dân phân khúc tầm trung với hiệu năng/giá thành vượt trội, chạy mát mẻ và kết hợp hoàn hảo với RTX 3060 / RTX 4060.',
    specs: {
      'Số nhân / Số luồng': '6 nhân / 12 luồng',
      'Xung nhịp Turbo': '4.4 GHz (Base 2.5 GHz)',
      'Bộ nhớ đệm': '18MB Intel Smart Cache',
      'Socket': 'LGA 1700',
      'Hỗ trợ RAM': 'DDR4 3200 MT/s, DDR5 4800 MT/s',
      'Bảo hành': '36 tháng chính hãng Intel Box'
    }
  },
  {
    id: 'prod-40',
    sku: 'CPU-AMD-R5-7600',
    name: 'Bộ Vi Xử Lý AMD Ryzen 5 7600 (6 Nhân 12 Luồng / Up to 5.1GHz / Socket AM5)',
    brand: 'AMD',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 5290000,
    originalPrice: 5990000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('AMD Ryzen 5 7600', '6 Nhân 12 Luồng • Up to 5.1 GHz • AM5'),
    gallery: ['https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80'],
    stock: 19,
    rating: 4.8,
    reviewCount: 25,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Bộ vi xử lý AMD AM5 tiết kiệm điện (65W TDP) đi kèm sẵn tản nhiệt Wraith Stealth và nhân đồ họa tích hợp, xung nhịp lên tới 5.1GHz chiến game cực mượt.',
    specs: {
      'Số nhân / Số luồng': '6 nhân / 12 luồng',
      'Xung nhịp': '3.8 GHz (Base) / 5.1 GHz (Boost)',
      'Bộ nhớ đệm': '32MB L3 Cache',
      'Socket': 'AM5 (Hỗ trợ DDR5)',
      'TDP': '65W (kèm tản nhiệt Wraith Stealth)',
      'Bảo hành': '36 tháng chính hãng AMD'
    }
  },
  {
    id: 'prod-41',
    sku: 'CPU-INTEL-I7-14700K',
    name: 'Bộ Vi Xử Lý Intel Core i7-14700K (20 Nhân 28 Luồng / Up to 5.6GHz / LGA 1700)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 10690000,
    originalPrice: 11790000,
    discountPercent: 9,
    image: 'https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Intel Core i7-14700K', '20 Nhân 28 Luồng • Up to 5.6 GHz'),
    gallery: ['https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=600&q=80'],
    stock: 11,
    rating: 4.9,
    reviewCount: 30,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'CPU cao cấp 20 nhân 28 luồng cân bằng xuất sắc giữa gaming FPS cao và dựng phim, render 3D đa luồng nặng.',
    specs: {
      'Số nhân / Số luồng': '20 nhân (8 P-Core + 12 E-Core) / 28 luồng',
      'Xung nhịp Turbo': '5.6 GHz',
      'Bộ nhớ đệm': '33MB Intel Smart Cache',
      'Socket': 'LGA 1700',
      'Hỗ trợ RAM': 'DDR5 5600 MT/s, DDR4 3200 MT/s',
      'Bảo hành': '36 tháng chính hãng Intel'
    }
  },
  {
    id: 'prod-42',
    sku: 'VGA-MSI-RTX3060-12G',
    name: 'Card Màn Hình MSI GeForce RTX 3060 VENTUS 2X 12G OC (12GB GDDR6)',
    brand: 'MSI',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 7490000,
    originalPrice: 8490000,
    discountPercent: 12,
    image: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('MSI RTX 3060 12GB OC', '12GB GDDR6 • Dual Fan • Ray Tracing'),
    gallery: ['https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80'],
    stock: 20,
    rating: 4.8,
    reviewCount: 58,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Lựa chọn VGA tầm giá 7 triệu có 12GB VRAM rộng rãi cho cả chơi game Full HD lẫn học Stable Diffusion, AI cơ bản và dựng video.',
    specs: {
      'Nhân đồ họa': 'NVIDIA GeForce RTX 3060',
      'Bộ nhớ': '12GB GDDR6 192-bit',
      'Cổng xuất hình': '3x DisplayPort 1.4a, 1x HDMI 2.1',
      'Nguồn khuyến nghị': '550W (1x 8-pin)',
      'Bảo hành': '36 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-43',
    sku: 'VGA-GIGA-RTX4060-EAGLE',
    name: 'Card Màn Hình Gigabyte GeForce RTX 4060 EAGLE OC 8GB GDDR6 (3 Fan)',
    brand: 'Gigabyte',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 8490000,
    originalPrice: 9490000,
    discountPercent: 11,
    image: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Gigabyte RTX 4060 EAGLE', '8GB GDDR6 • 3 Fan WINDFORCE • DLSS 3'),
    gallery: ['https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=600&q=80'],
    stock: 18,
    rating: 4.8,
    reviewCount: 37,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Thiết kế 3 quạt WINDFORCE mát mẻ êm ái, hỗ trợ DLSS 3 Frame Generation giúp tăng gấp đôi FPS trong các tựa game AAA mới.',
    specs: {
      'Nhân đồ họa': 'NVIDIA GeForce RTX 4060',
      'Bộ nhớ': '8GB GDDR6 128-bit',
      'Tản nhiệt': '3 quạt WINDFORCE quay đảo chiều',
      'Cổng xuất hình': '2x DisplayPort 1.4a, 2x HDMI 2.1a',
      'Nguồn khuyến nghị': '450W–550W (1x 8-pin)',
      'Bảo hành': '36 tháng chính hãng Gigabyte'
    }
  },
  {
    id: 'prod-44',
    sku: 'VGA-ASUS-RTX4070S-TUF',
    name: 'Card Màn Hình ASUS TUF Gaming GeForce RTX 4070 SUPER 12GB GDDR6X OC',
    brand: 'ASUS',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 18990000,
    originalPrice: 20990000,
    discountPercent: 10,
    image: 'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('ASUS TUF RTX 4070 SUPER', '12GB GDDR6X • 3 Fan Axial-tech'),
    gallery: ['https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=600&q=80'],
    stock: 10,
    rating: 5.0,
    reviewCount: 23,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Card đồ họa chuẩn 2K QHD Gaming với 12GB GDDR6X siêu nhanh, vỏ kim loại TUF chuẩn quân đội cực kỳ mát và bền.',
    specs: {
      'Nhân đồ họa': 'NVIDIA GeForce RTX 4070 SUPER',
      'Bộ nhớ': '12GB GDDR6X 192-bit',
      'Cổng xuất hình': '3x DisplayPort 1.4a, 1x HDMI 2.1a',
      'Nguồn khuyến nghị': '750W (16-pin 12VHPWR)',
      'Bảo hành': '36 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-45',
    sku: 'RAM-KINGSTON-16GB-DDR4',
    name: 'RAM Desktop Kingston Fury Beast 16GB (2x8GB) DDR4 3200MHz CL16',
    brand: 'Kingston',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 1090000,
    originalPrice: 1290000,
    discountPercent: 16,
    image: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Kingston Fury 16GB DDR4', 'Kit 2x8GB • 3200MHz • Tản nhiệt nhôm'),
    gallery: ['https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80'],
    stock: 35,
    rating: 4.8,
    reviewCount: 61,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Kit RAM Dual Channel 16GB DDR4 phổ biến nhất cho PC văn phòng và gaming tầm trung, hỗ trợ ép xung tự động XMP 3200MHz.',
    specs: {
      'Dung lượng': '16GB (Kit 2x8GB)',
      'Chuẩn RAM': 'DDR4 Desktop',
      'Tốc độ Bus': '3200 MHz (CL16)',
      'Điện áp': '1.35V',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-46',
    sku: 'RAM-CORSAIR-32GB-DDR5',
    name: 'RAM Desktop Corsair Vengeance RGB 32GB (2x16GB) DDR5 6000MHz CL30',
    brand: 'Corsair',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 3490000,
    originalPrice: 3990000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Corsair Vengeance RGB', '32GB DDR5 6000MHz • CL30 • iCUE RGB'),
    gallery: ['https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80'],
    stock: 19,
    rating: 4.9,
    reviewCount: 27,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Kit RAM DDR5 độ trễ thấp CL30 tối ưu cho cả AMD EXPO lẫn Intel XMP 3.0 cùng 10 vùng LED RGB điều khiển qua phần mềm Corsair iCUE.',
    specs: {
      'Dung lượng': '32GB (Kit 2x16GB)',
      'Chuẩn RAM': 'DDR5 Desktop',
      'Tốc độ Bus': '6000 MHz (CL30)',
      'Tương thích': 'Intel XMP 3.0 & AMD EXPO',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-47',
    sku: 'RAM-CRUCIAL-16GB-SO-DDR5',
    name: 'RAM Laptop Crucial 16GB DDR5 5600MHz (SO-DIMM)',
    brand: 'Crucial',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 1290000,
    originalPrice: 1490000,
    discountPercent: 13,
    image: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Crucial 16GB Laptop DDR5', 'SO-DIMM • 5600MHz • Nâng cấp Laptop'),
    gallery: ['https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=600&q=80'],
    stock: 25,
    rating: 4.8,
    reviewCount: 19,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Thanh RAM chuyên dụng để nâng cấp Laptop đời mới chạy chuẩn DDR5, tự động tương thích tốc độ 4800MHz / 5200MHz / 5600MHz.',
    specs: {
      'Dung lượng': '16GB (1x16GB)',
      'Chuẩn RAM': 'DDR5 SO-DIMM (Laptop)',
      'Tốc độ Bus': '5600 MHz',
      'Điện áp': '1.1V siêu tiết kiệm pin',
      'Bảo hành': '36 tháng chính hãng Micron / Crucial'
    }
  },
  {
    id: 'prod-48',
    sku: 'GEAR-MOUSE-G304',
    name: 'Chuột Không Dây Logitech G304 LIGHTSPEED Wireless Hero 12K',
    brand: 'Logitech',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 790000,
    originalPrice: 950000,
    discountPercent: 17,
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Logitech G304 LIGHTSPEED', 'Hero 12K • Không dây 1ms • Pin 250 giờ'),
    gallery: ['https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80'],
    stock: 42,
    rating: 4.9,
    reviewCount: 112,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Mẫu chuột không dây bán chạy hàng đầu cho học tập, văn phòng và chơi game nhờ độ trễ 1ms không dây LIGHTSPEED và thời lượng pin lên tới 250 giờ chỉ với 1 viên pin AA.',
    specs: {
      'Cảm biến': 'HERO 12K (200 - 12,000 DPI)',
      'Kết nối': 'Wireless 2.4GHz LIGHTSPEED (USB Receiver)',
      'Trọng lượng': '99 gram',
      'Thời lượng pin': '250 giờ (1 pin AA)',
      'Bảo hành': '24 tháng chính hãng Logitech'
    }
  },
  {
    id: 'prod-49',
    sku: 'GEAR-MOUSE-VIPER-V3',
    name: 'Chuột Gaming Không Dây Razer Viper V3 HyperSpeed (30K DPI / 82g)',
    brand: 'Razer',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 1790000,
    originalPrice: 2190000,
    discountPercent: 18,
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Razer Viper V3 HyperSpeed', 'Focus Pro 30K • 82g • eSports Wireless'),
    gallery: ['https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=600&q=80'],
    stock: 20,
    rating: 4.9,
    reviewCount: 31,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Thiết kế đối xứng dành riêng cho game thủ FPS (Valorant, CS2), cảm biến Focus Pro 30K hàng đầu thế giới và trọng lượng nhẹ chỉ 82g.',
    specs: {
      'Cảm biến': 'Razer Focus Pro 30K Optical',
      'Switch': 'Razer Mechanical Gen-2 (60 triệu lần nhấn)',
      'Kết nối': 'Razer HyperSpeed Wireless 2.4GHz',
      'Trọng lượng': '82 gram',
      'Thời lượng pin': 'Lên tới 280 giờ',
      'Bảo hành': '24 tháng chính hãng Razer'
    }
  },
  {
    id: 'prod-50',
    sku: 'GEAR-KEY-AULA-F75',
    name: 'Bàn Phím Cơ Không Dây AULA F75 3 Mode Gasket Mount / Reaper Switch',
    brand: 'AULA',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 1190000,
    originalPrice: 1450000,
    discountPercent: 18,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('AULA F75 Wireless 3 Mode', 'Layout 75% • Gasket Mount • Núm xoay'),
    gallery: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80'],
    stock: 32,
    rating: 4.9,
    reviewCount: 85,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Bàn phím cơ quốc dân layout 75% có núm xoay chỉnh âm lượng, lót sẵn 5 lớp foam tiêu âm cho âm gõ thocky cực êm ngay khi mở hộp.',
    specs: {
      'Bố cục phím': '75% (80 phím + 1 núm xoay)',
      'Kết nối': '3 Mode: Wireless 2.4GHz / Bluetooth 5.0 / USB-C',
      'Switch': 'LEOBOG Reaper Linear (Pre-lubed, Hotswap 5-pin)',
      'Keycap': 'PBT Double-shot Cherry Profile',
      'Pin': '4000mAh',
      'Bảo hành': '12 tháng chính hãng'
    }
  },
  {
    id: 'prod-51',
    sku: 'GEAR-KEY-KEYCHRON-K2P',
    name: 'Bàn Phím Cơ Không Dây Keychron K2 Pro QMK/VIA Aluminum RGB (Mac & Windows)',
    brand: 'Keychron',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2490000,
    originalPrice: 2890000,
    discountPercent: 14,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    fallbackImage: createTechPlaceholder('Keychron K2 Pro QMK/VIA', 'Khung nhôm • Mac & Win • Hotswap RGB'),
    gallery: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80'],
    stock: 16,
    rating: 4.9,
    reviewCount: 43,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Bàn phím cơ cao cấp khung nhôm CNC hỗ trợ remap phím QMK/VIA, chuyển đổi mượt mà giữa macOS và Windows với keycap PBT OSA.',
    specs: {
      'Bố cục phím': '75% (84 phím)',
      'Kết nối': 'Bluetooth 5.1 (3 thiết bị) & USB Type-C',
      'Tùy biến': 'Hỗ trợ QMK / VIA, Hotswap 5-pin',
      'Tương thích': 'macOS / Windows / Linux (kèm nút Mac & Win)',
      'Pin': '4000mAh',
      'Bảo hành': '12 tháng chính hãng Keychron'
    }
  },

  /* ========================================================================
     BỔ SUNG +5 SẢN PHẨM MỖI LOẠI (prod-52 .. prod-111)
     ======================================================================== */

  // --- +5 Laptop Văn Phòng (prod-52 .. prod-56) ---
  {
    id: 'prod-52',
    sku: 'LAP-LG-GRAM16-2024',
    name: 'Laptop LG Gram 16 2024 Intel Core Ultra 7 155H / 16GB RAM / 512GB SSD / 16" WQXGA 1.19kg',
    brand: 'LG',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 34990000,
    originalPrice: 38990000,
    discountPercent: 10,
    stock: 9,
    rating: 4.9,
    reviewCount: 22,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'LG Gram 16 siêu nhẹ chỉ 1.19kg với khung hợp kim Magie chuẩn độ bền quân đội MIL-STD-810H, pin 77Wh cho cả ngày dài làm việc di động.',
    specs: {
      'CPU': 'Intel Core Ultra 7 155H (16 nhân, 22 luồng, AI NPU)',
      'RAM': '16GB LPDDR5X 7467MHz',
      'Ổ cứng': '512GB PCIe 4.0 NVMe SSD',
      'Màn hình': '16.0 inch WQXGA (2560x1600) IPS Anti-Glare 99% DCI-P3',
      'Trọng lượng': '1.19 kg',
      'Bảo hành': '12 tháng chính hãng LG'
    }
  },
  {
    id: 'prod-53',
    sku: 'LAP-LENOVO-THINKPAD-X1G11',
    name: 'Laptop Lenovo ThinkPad X1 Carbon Gen 11 Core i7-1355U / 16GB / 512GB SSD / 14" FHD+ IPS',
    brand: 'Lenovo',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 37990000,
    originalPrice: 42990000,
    discountPercent: 12,
    stock: 7,
    rating: 4.9,
    reviewCount: 19,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Biểu tượng laptop doanh nhân với khung sợi carbon siêu bền, bàn phím ThinkPad trứ danh kèm TrackPoint và bảo mật vân tay + IR Camera.',
    specs: {
      'CPU': 'Intel Core i7-1355U (10 nhân, 12 luồng, up to 5.0 GHz)',
      'RAM': '16GB LPDDR5 6400MHz',
      'Ổ cứng': '512GB PCIe 4.0 SSD',
      'Màn hình': '14.0 inch WUXGA (1920x1200) IPS 400 nits 100% sRGB',
      'Trọng lượng': '1.12 kg',
      'Bảo hành': '36 tháng Lenovo Premier Support'
    }
  },
  {
    id: 'prod-54',
    sku: 'LAP-ASUS-ZENBOOK-UX3405',
    name: 'Laptop ASUS Zenbook 14 OLED UX3405MA Core Ultra 5 125H / 16GB / 512GB SSD / 14" 3K 120Hz',
    brand: 'ASUS',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 24990000,
    originalPrice: 27990000,
    discountPercent: 11,
    stock: 15,
    rating: 4.8,
    reviewCount: 34,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Zenbook 14 OLED thanh lịch với màn hình Lumina OLED 3K 120Hz rực rỡ, vỏ nhôm nguyên khối mỏng 14.9mm và pin 75Wh.',
    specs: {
      'CPU': 'Intel Core Ultra 5 125H (14 nhân, 18 luồng)',
      'RAM': '16GB LPDDR5X',
      'Ổ cứng': '512GB PCIe 4.0 NVMe SSD',
      'Màn hình': '14.0 inch 3K (2880x1800) OLED 120Hz, 100% DCI-P3',
      'Trọng lượng': '1.2 kg',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-55',
    sku: 'LAP-MSFT-SURFACE-PRO9',
    name: 'Laptop Microsoft Surface Pro 9 (2-in-1) Core i5-1235U / 16GB RAM / 256GB SSD / 13" 120Hz',
    brand: 'Microsoft',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 25490000,
    originalPrice: 28990000,
    discountPercent: 12,
    stock: 8,
    rating: 4.7,
    reviewCount: 16,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Thiết bị lai 2-in-1 linh hoạt vừa là máy tính bảng cảm ứng 120Hz vừa là laptop văn phòng chuyên nghiệp với chân đế gập 165 độ.',
    specs: {
      'CPU': 'Intel Core i5-1235U (10 nhân, 12 luồng)',
      'RAM': '16GB LPDDR5',
      'Ổ cứng': '256GB Removable SSD',
      'Màn hình': '13.0 inch PixelSense Flow (2880x1920) 120Hz Cảm ứng',
      'Trọng lượng': '0.88 kg (chưa gồm bàn phím)',
      'Bảo hành': '12 tháng chính hãng'
    }
  },
  {
    id: 'prod-56',
    sku: 'LAP-HP-PAVILION-15EG3',
    name: 'Laptop HP Pavilion 15-eg3093TU Core i5-1335U / 16GB RAM / 512GB SSD / 15.6" FHD IPS',
    brand: 'HP',
    category: 'laptop-van-phong',
    categoryName: 'Laptop Văn Phòng',
    price: 16490000,
    originalPrice: 18490000,
    discountPercent: 11,
    stock: 20,
    rating: 4.6,
    reviewCount: 41,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Laptop màn hình lớn 15.6 inch kèm bàn phím số Numpad tiện nhập liệu kế toán, văn phòng và học tập sinh viên.',
    specs: {
      'CPU': 'Intel Core i5-1335U (10 nhân, 12 luồng, up to 4.6 GHz)',
      'RAM': '16GB DDR4 3200MHz',
      'Ổ cứng': '512GB PCIe NVMe SSD',
      'Màn hình': '15.6 inch Full HD (1920x1080) IPS chống chói',
      'Trọng lượng': '1.74 kg',
      'Bảo hành': '12 tháng chính hãng HP'
    }
  },

  // --- +5 Laptop Gaming (prod-57 .. prod-61) ---
  {
    id: 'prod-57',
    sku: 'LAP-ASUS-ZEPHYRUS-G14',
    name: 'Laptop Gaming ASUS ROG Zephyrus G14 GA403UV Ryzen 9 8945HS / RTX 4060 8GB / 16GB / 1TB OLED',
    brand: 'ASUS',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 44990000,
    originalPrice: 48990000,
    discountPercent: 8,
    stock: 10,
    rating: 4.9,
    reviewCount: 27,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Ultrabook Gaming CNC nguyên khối siêu mỏng 1.5kg trang bị màn hình ROG Nebula OLED 3K 120Hz và dải LED Slash Lighting ấn tượng.',
    specs: {
      'CPU': 'AMD Ryzen 9 8945HS (8 nhân, 16 luồng, up to 5.2 GHz)',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6',
      'RAM': '16GB LPDDR5X 6400MHz',
      'Ổ cứng': '1TB PCIe 4.0 NVMe SSD',
      'Màn hình': '14" 3K (2880x1800) OLED 120Hz 0.2ms G-Sync',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-58',
    sku: 'LAP-LENOVO-LEGION-PRO5',
    name: 'Laptop Gaming Lenovo Legion Pro 5 16IRX9 Core i7-14700HX / RTX 4060 8GB / 32GB / 1TB SSD',
    brand: 'Lenovo',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 41990000,
    originalPrice: 45990000,
    discountPercent: 9,
    stock: 11,
    rating: 4.9,
    reviewCount: 35,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Dòng Legion Pro hiệu năng cao với hệ thống tản nhiệt ColdFront tối ưu giữ TDP ổn định khi chơi game AAA và dựng phim 4K.',
    specs: {
      'CPU': 'Intel Core i7-14700HX (20 nhân, 28 luồng)',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6 (140W)',
      'RAM': '32GB DDR5 5600MHz',
      'Ổ cứng': '1TB M.2 PCIe 4.0 SSD',
      'Màn hình': '16" WQXGA (2560x1600) IPS 240Hz 500 nits',
      'Bảo hành': '24 tháng chính hãng Lenovo'
    }
  },
  {
    id: 'prod-59',
    sku: 'LAP-GIGA-AORUS-16X',
    name: 'Laptop Gaming Gigabyte AORUS 16X 9KG Core i7-13650HX / RTX 4060 8GB / 16GB DDR5 / 1TB SSD',
    brand: 'Gigabyte',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 33990000,
    originalPrice: 36990000,
    discountPercent: 8,
    stock: 8,
    rating: 4.8,
    reviewCount: 15,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Gigabyte AORUS 16X sở hữu viền màn hình siêu mỏng 4 cạnh tỷ lệ hiển thị 91%, tản nhiệt WINDFORCE Infinity mát mẻ.',
    specs: {
      'CPU': 'Intel Core i7-13650HX (14 nhân, 20 luồng)',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4060 8GB GDDR6 (140W)',
      'RAM': '16GB DDR5 4800MHz',
      'Ổ cứng': '1TB PCIe 4.0 NVMe SSD',
      'Màn hình': '16" WQXGA (2560x1600) IPS 165Hz 100% sRGB',
      'Bảo hành': '24 tháng chính hãng Gigabyte'
    }
  },
  {
    id: 'prod-60',
    sku: 'LAP-ACER-NITRO-V15',
    name: 'Laptop Gaming Acer Nitro V ANV15-51 Core i5-13420H / RTX 4050 6GB / 16GB DDR5 / 512GB SSD',
    brand: 'Acer',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 21490000,
    originalPrice: 24490000,
    discountPercent: 12,
    stock: 22,
    rating: 4.7,
    reviewCount: 58,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Laptop gaming quốc dân tầm giá 20 triệu trang bị RTX 4050 hỗ trợ DLSS 3 và màn hình 144Hz mượt mà cho sinh viên kỹ thuật và game thủ.',
    specs: {
      'CPU': 'Intel Core i5-13420H (8 nhân, 12 luồng)',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4050 6GB GDDR6',
      'RAM': '16GB DDR5 5200MHz',
      'Ổ cứng': '512GB PCIe NVMe SSD',
      'Màn hình': '15.6" Full HD IPS 144Hz',
      'Bảo hành': '12 tháng chính hãng Acer 3S1'
    }
  },
  {
    id: 'prod-61',
    sku: 'LAP-DELL-ALIENWARE-M18',
    name: 'Laptop Gaming Dell Alienware m18 R2 Core i9-14900HX / RTX 4080 12GB / 32GB / 1TB SSD / 18" QHD+',
    brand: 'Dell',
    category: 'laptop-gaming',
    categoryName: 'Laptop Gaming',
    price: 74990000,
    originalPrice: 79990000,
    discountPercent: 6,
    stock: 4,
    rating: 5.0,
    reviewCount: 9,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Quái vật thay thế máy bàn 18 inch với buồng hơi Cryo-tech 4 quạt, phím cơ CherryMX siêu mỏng và vòng LED AlienFX đặc trưng.',
    specs: {
      'CPU': 'Intel Core i9-14900HX (24 nhân, 32 luồng)',
      'Card đồ họa (GPU)': 'NVIDIA GeForce RTX 4080 12GB GDDR6 (175W)',
      'RAM': '32GB DDR5 5600MHz',
      'Ổ cứng': '1TB PCIe 4.0 NVMe SSD',
      'Màn hình': '18.0" QHD+ (2560x1600) 165Hz 100% DCI-P3',
      'Bảo hành': '12 tháng Dell ProSupport'
    }
  },

  // --- +5 PC Gaming (prod-62 .. prod-66) ---
  {
    id: 'prod-62',
    sku: 'PC-GAME-WHITE-AERO4070',
    name: 'PC Gaming TechGear Snow White i5 14600K / RTX 4070 Aero 12GB / 32GB DDR5 / Tản Nước LCD',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 36990000,
    originalPrice: 39990000,
    discountPercent: 8,
    stock: 6,
    rating: 4.9,
    reviewCount: 17,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Bộ PC tông trắng Snow White đồng bộ từ vỏ case kính bể cá, dây nối dài bọc lưới, VGA Aero trắng đến tản nhiệt nước AIO màn LCD.',
    specs: {
      'CPU': 'Intel Core i5-14600K (14 nhân, 20 luồng)',
      'Card đồ họa (GPU)': 'Gigabyte RTX 4070 AERO OC 12GB White',
      'RAM': '32GB DDR5 6000MHz RGB White',
      'Ổ cứng': '1TB SSD PCIe 4.0 NVMe',
      'Vỏ case': 'Lian Li O11 Vision Compact White',
      'Bảo hành': '36 tháng chính hãng từng linh kiện'
    }
  },
  {
    id: 'prod-63',
    sku: 'PC-GAME-ITX-TERRA4070',
    name: 'PC Gaming Mini-ITX TechGear Terra Ryzen 5 7600X / RTX 4070 12GB / 32GB DDR5 / Vỏ Nhôm Nhỏ Gọn',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 34490000,
    originalPrice: 36990000,
    discountPercent: 7,
    stock: 5,
    rating: 4.9,
    reviewCount: 11,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Cỗ máy chơi game 2K nhỏ gọn chỉ 10.4 lít đặt gọn trên bàn làm việc với vỏ nhôm phay kết hợp gỗ óc chó tinh tế.',
    specs: {
      'CPU': 'AMD Ryzen 5 7600X (6 nhân, 12 luồng)',
      'Mainboard': 'MSI MPG B650I EDGE WIFI Mini-ITX',
      'Card đồ họa (GPU)': 'ASUS Dual GeForce RTX 4070 12GB',
      'RAM': '32GB DDR5 6000MHz Low Profile',
      'Nguồn (PSU)': 'SFX 750W 80 Plus Gold Full Modular',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-64',
    sku: 'PC-GAME-NORTH-RX7800XT',
    name: 'PC Gaming TechGear North Wood Ryzen 7 7700 / RX 7800 XT 16GB / 32GB DDR5 / 1TB NVMe',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 32990000,
    originalPrice: 35990000,
    discountPercent: 8,
    stock: 7,
    rating: 4.8,
    reviewCount: 14,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Kết hợp phong cách nội thất Bắc Âu nan gỗ sang trọng cùng sức mạnh thuần gaming 16GB VRAM từ Radeon RX 7800 XT.',
    specs: {
      'CPU': 'AMD Ryzen 7 7700 (8 nhân, 16 luồng)',
      'Card đồ họa (GPU)': 'Sapphire NITRO+ RX 7800 XT 16GB GDDR6',
      'RAM': '32GB DDR5 6000MHz',
      'Ổ cứng': '1TB NVMe PCIe 4.0',
      'Vỏ case': 'Fractal Design North Charcoal Wood',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-65',
    sku: 'PC-GAME-ESPORT-RX6600',
    name: 'PC Gaming TechGear Esports i3 13100F / RX 6600 8GB / 16GB RAM / 512GB NVMe (Full HD 144Hz)',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 12990000,
    originalPrice: 14490000,
    discountPercent: 10,
    stock: 16,
    rating: 4.7,
    reviewCount: 38,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Cấu hình tối ưu chi phí cho các tựa game Esports như Valorant, CS2, Liên Minh Huyền Thoại với FPS cao ổn định ở màn 144Hz.',
    specs: {
      'CPU': 'Intel Core i3-13100F (4 nhân, 8 luồng)',
      'Card đồ họa (GPU)': 'ASRock Radeon RX 6600 8GB GDDR6',
      'RAM': '16GB DDR4 3200MHz (2x8GB)',
      'Ổ cứng': '512GB SSD NVMe Gen4',
      'Nguồn (PSU)': '550W 80 Plus Bronze',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-66',
    sku: 'PC-GAME-CYBER-U9-4080S',
    name: 'PC Gaming TechGear Cyber Core Ultra 9 285K / RTX 4080 Super 16GB / 64GB DDR5 / 2TB NVMe',
    brand: 'TechGear',
    category: 'pc-gaming',
    categoryName: 'PC Gaming',
    price: 68990000,
    originalPrice: 73990000,
    discountPercent: 7,
    stock: 3,
    rating: 5.0,
    reviewCount: 6,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Dàn PC khung Open-Frame thiết kế tương lai với Intel Core Ultra 9 thế hệ mới nhất, phục vụ gaming 4K Max Setting và AI/Render chuyên sâu.',
    specs: {
      'CPU': 'Intel Core Ultra 9 285K (24 nhân, 24 luồng)',
      'Card đồ họa (GPU)': 'ASUS ROG Strix RTX 4080 SUPER 16GB',
      'RAM': '64GB (2x32GB) DDR5 6400MHz',
      'Ổ cứng': '2TB WD Black SN850X PCIe 4.0',
      'Nguồn (PSU)': '1000W 80 Plus Gold ATX 3.1',
      'Bảo hành': '36 tháng chính hãng'
    }
  },

  // --- +5 PC Văn Phòng (prod-67 .. prod-71) ---
  {
    id: 'prod-67',
    sku: 'PC-OFFICE-APPLE-MACMINI-M2',
    name: 'PC Mini Apple Mac mini M2 2023 (8-core CPU / 10-core GPU / 16GB RAM / 256GB SSD)',
    brand: 'Apple',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 17990000,
    originalPrice: 19990000,
    discountPercent: 10,
    stock: 14,
    rating: 4.9,
    reviewCount: 29,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'Máy tính để bàn siêu nhỏ gọn nguyên khối nhôm từ Apple, vận hành êm ái tuyệt đối, lý tưởng cho lập trình iOS, văn phòng và dựng video nhẹ.',
    specs: {
      'CPU': 'Apple M2 (8 nhân CPU, 10 nhân GPU)',
      'RAM': '16GB Unified Memory',
      'Ổ cứng': '256GB SSD NVMe Apple',
      'Kết nối': '2x Thunderbolt 4, HDMI, 2x USB-A, LAN Gigabit, Wi-Fi 6E',
      'Bảo hành': '12 tháng chính hãng Apple Việt Nam'
    }
  },
  {
    id: 'prod-68',
    sku: 'PC-OFFICE-ASUS-NUC14',
    name: 'Mini PC ASUS NUC 14 Pro Core Ultra 5 125H / 16GB DDR5 / 512GB SSD / Wi-Fi 6E',
    brand: 'ASUS',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 15490000,
    originalPrice: 16990000,
    discountPercent: 9,
    stock: 11,
    rating: 4.8,
    reviewCount: 12,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Mini PC kích thước chỉ 11x11cm gắn gọn sau lưng màn hình qua ngàm VESA, hiệu năng Intel Core Ultra tích hợp AI NPU tiết kiệm điện.',
    specs: {
      'CPU': 'Intel Core Ultra 5 125H (14 nhân, 18 luồng)',
      'RAM': '16GB DDR5 5600MHz SO-DIMM',
      'Ổ cứng': '512GB M.2 PCIe 4.0 SSD',
      'Kết nối': '2x Thunderbolt 4, 2x HDMI 2.1, LAN 2.5G',
      'Bảo hành': '36 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-69',
    sku: 'PC-OFFICE-HP-AIO24',
    name: 'PC All-in-One HP ProOne 240 G10 23.8" FHD IPS Core i5-1335U / 16GB / 512GB SSD (Kèm Phím Chuột)',
    brand: 'HP',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 16990000,
    originalPrice: 18590000,
    discountPercent: 9,
    stock: 9,
    rating: 4.7,
    reviewCount: 14,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Giải pháp máy tính All-in-One gọn gàng chỉ cần 1 dây nguồn duy nhất, tích hợp sẵn màn hình 23.8 inch, loa, webcam và bộ phím chuột.',
    specs: {
      'CPU': 'Intel Core i5-1335U (10 nhân, 12 luồng)',
      'RAM': '16GB DDR4 3200MHz',
      'Ổ cứng': '512GB NVMe SSD',
      'Màn hình': '23.8 inch Full HD IPS viền mỏng',
      'Phụ kiện': 'Kèm bàn phím & chuột không dây HP',
      'Bảo hành': '12 tháng chính hãng HP'
    }
  },
  {
    id: 'prod-70',
    sku: 'PC-OFFICE-LENOVO-M70S',
    name: 'PC Đồng Bộ Lenovo ThinkCentre M70s Gen 4 SFF Core i5-13400 / 16GB / 512GB SSD / Windows 11 Pro',
    brand: 'Lenovo',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 14290000,
    originalPrice: 15990000,
    discountPercent: 11,
    stock: 13,
    rating: 4.8,
    reviewCount: 18,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Máy tính đồng bộ chuẩn doanh nghiệp dáng SFF tiết kiệm diện tích, vận hành bền bỉ 24/7 cho kế toán, ngân hàng và văn phòng công ty.',
    specs: {
      'CPU': 'Intel Core i5-13400 (10 nhân, 16 luồng)',
      'RAM': '16GB DDR4 3200MHz',
      'Ổ cứng': '512GB SSD PCIe 4.0',
      'Hệ điều hành': 'Windows 11 Pro bản quyền',
      'Bảo hành': '36 tháng tận nơi Lenovo'
    }
  },
  {
    id: 'prod-71',
    sku: 'PC-OFFICE-SILENT-R7',
    name: 'PC Văn Phòng TechGear Workstation Silent Ryzen 7 5700G / 32GB RAM / 1TB NVMe / Vỏ Cách Âm',
    brand: 'TechGear',
    category: 'pc-van-phong',
    categoryName: 'PC Văn Phòng',
    price: 13990000,
    originalPrice: 15490000,
    discountPercent: 10,
    stock: 10,
    rating: 4.8,
    reviewCount: 21,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Cấu hình 8 nhân 16 luồng kèm 32GB RAM trong vỏ case cách âm tĩnh lặng, xử lý mượt bảng tính Excel nặng, chạy máy ảo và lập trình.',
    specs: {
      'CPU': 'AMD Ryzen 7 5700G (8 nhân, 16 luồng, Radeon Graphics)',
      'RAM': '32GB DDR4 3200MHz (2x16GB)',
      'Ổ cứng': '1TB NVMe PCIe SSD',
      'Vỏ case': 'Be Quiet! Pure Base cách âm',
      'Bảo hành': '36 tháng chính hãng'
    }
  },

  // --- +5 CPU (prod-72 .. prod-76) ---
  {
    id: 'prod-72',
    sku: 'CPU-AMD-R9-7950X3D',
    name: 'Bộ Vi Xử Lý AMD Ryzen 9 7950X3D (16 Nhân 32 Luồng / Up to 5.7GHz / 144MB Cache / AM5)',
    brand: 'AMD',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 15990000,
    originalPrice: 17490000,
    discountPercent: 9,
    stock: 8,
    rating: 5.0,
    reviewCount: 24,
    featured: true,
    bestSeller: false,
    isNew: false,
    description: 'Flagship đa nhiệm kết hợp sức mạnh render 16 nhân và bộ nhớ đệm 3D V-Cache khổng lồ cho hiệu năng gaming đỉnh cao.',
    specs: {
      'Socket': 'AMD AM5',
      'Số nhân / luồng': '16 Nhân / 32 Luồng',
      'Xung nhịp': '4.2 GHz (Boost 5.7 GHz)',
      'Bộ nhớ đệm': '144MB Total Cache (3D V-Cache)',
      'TDP': '120W',
      'Bảo hành': '36 tháng chính hãng AMD'
    }
  },
  {
    id: 'prod-73',
    sku: 'CPU-INTEL-U9-285K',
    name: 'Bộ Vi Xử Lý Intel Core Ultra 9 285K (24 Nhân / Up to 5.7GHz / AI NPU / Socket LGA1851)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 16490000,
    originalPrice: 17990000,
    discountPercent: 8,
    stock: 9,
    rating: 4.9,
    reviewCount: 13,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Kiến trúc Arrow Lake hoàn toàn mới tích hợp NPU tăng tốc AI, hiệu suất trên mỗi watt vượt trội và nhiệt độ mát mẻ hơn thế hệ trước.',
    specs: {
      'Socket': 'Intel LGA 1851',
      'Số nhân / luồng': '24 Nhân (8P + 16E) / 24 Luồng',
      'Xung nhịp tối đa': '5.7 GHz',
      'AI Engine': 'Intel AI Boost NPU 13 TOPS',
      'Bảo hành': '36 tháng chính hãng Intel'
    }
  },
  {
    id: 'prod-74',
    sku: 'CPU-INTEL-I5-13600K',
    name: 'Bộ Vi Xử Lý Intel Core i5-13600K (14 Nhân 20 Luồng / Up to 5.1GHz / LGA1700)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 6890000,
    originalPrice: 7790000,
    discountPercent: 12,
    stock: 20,
    rating: 4.9,
    reviewCount: 47,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'CPU tầm trung hiệu năng/giá thành xuất sắc nhất cho cả gaming và làm đồ họa 2D/3D với 6 nhân P-Core và 8 nhân E-Core.',
    specs: {
      'Socket': 'Intel LGA 1700',
      'Số nhân / luồng': '14 Nhân (6P + 8E) / 20 Luồng',
      'Xung nhịp': '3.5 GHz (Boost 5.1 GHz)',
      'Bộ nhớ đệm': '24MB Intel Smart Cache',
      'Bảo hành': '36 tháng chính hãng Intel'
    }
  },
  {
    id: 'prod-75',
    sku: 'CPU-AMD-R7-9700X',
    name: 'Bộ Vi Xử Lý AMD Ryzen 7 9700X (8 Nhân 16 Luồng / Kiến Trúc Zen 5 / Up to 5.5GHz / 65W)',
    brand: 'AMD',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 9490000,
    originalPrice: 10490000,
    discountPercent: 10,
    stock: 14,
    rating: 4.8,
    reviewCount: 18,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Kiến trúc Zen 5 mới nhất cho hiệu năng đơn nhân cực cao chỉ với mức TDP 65W siêu mát mẻ trên nền tảng AM5.',
    specs: {
      'Socket': 'AMD AM5',
      'Số nhân / luồng': '8 Nhân / 16 Luồng',
      'Xung nhịp': '3.8 GHz (Boost 5.5 GHz)',
      'TDP': '65W',
      'Bảo hành': '36 tháng chính hãng AMD'
    }
  },
  {
    id: 'prod-76',
    sku: 'CPU-INTEL-I3-13100F',
    name: 'Bộ Vi Xử Lý Intel Core i3-13100F (4 Nhân 8 Luồng / Up to 4.5GHz / LGA1700)',
    brand: 'Intel',
    category: 'cpu',
    categoryName: 'CPU - Bộ Vi Xử Lý',
    price: 2490000,
    originalPrice: 2890000,
    discountPercent: 14,
    stock: 30,
    rating: 4.7,
    reviewCount: 62,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Lựa chọn tối ưu ngân sách cho dàn PC Gaming nhập môn hoặc máy văn phòng chạy kèm VGA rời, đi kèm sẵn tản nhiệt hãng.',
    specs: {
      'Socket': 'Intel LGA 1700',
      'Số nhân / luồng': '4 Nhân / 8 Luồng',
      'Xung nhịp': '3.4 GHz (Boost 4.5 GHz)',
      'TDP': '58W',
      'Bảo hành': '36 tháng chính hãng Intel'
    }
  },

  // --- +5 Mainboard (prod-77 .. prod-81) ---
  {
    id: 'prod-77',
    sku: 'MB-ASUS-ROG-Z790-F',
    name: 'Mainboard ASUS ROG STRIX Z790-F GAMING WIFI II (LGA 1700 / ATX / DDR5 / Wi-Fi 7)',
    brand: 'ASUS',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 10990000,
    originalPrice: 12290000,
    discountPercent: 11,
    stock: 7,
    rating: 4.9,
    reviewCount: 16,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Bo mạch chủ ATX cao cấp dàn VRM 16+1+2 phase 90A cân tốt i9-14900K, trang bị 5 khe M.2 NVMe và kết nối Wi-Fi 7 siêu tốc.',
    specs: {
      'Socket / Chipset': 'Intel LGA 1700 / Z790',
      'Kích thước': 'ATX',
      'Hỗ trợ RAM': '4 khe DDR5 (Up to 8000+ MT/s OC)',
      'Lưu trữ': '5x M.2 PCIe 4.0, 4x SATA 6Gb/s',
      'Kết nối': 'Wi-Fi 7, Bluetooth 5.4, LAN 2.5Gb',
      'Bảo hành': '36 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-78',
    sku: 'MB-GIGA-B650E-AORUS-ICE',
    name: 'Mainboard Gigabyte B650E AORUS ELITE X AX ICE (AM5 / ATX / White PCB / PCIe 5.0)',
    brand: 'Gigabyte',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 6790000,
    originalPrice: 7490000,
    discountPercent: 9,
    stock: 10,
    rating: 4.9,
    reviewCount: 21,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Bo mạch chủ AM5 bảng mạch trắng tinh khiết từ PCB tới giáp tản nhiệt bạc, hỗ trợ khe cắm VGA PCIe 5.0 x16 cho các dàn PC White.',
    specs: {
      'Socket / Chipset': 'AMD AM5 / B650E',
      'Kích thước': 'ATX (White PCB)',
      'Hỗ trợ RAM': '4 khe DDR5 (Up to 8000 MT/s)',
      'Khe mở rộng': '1x PCIe 5.0 x16, 3x M.2',
      'Kết nối': 'Wi-Fi 6E, LAN 2.5Gb',
      'Bảo hành': '36 tháng chính hãng Gigabyte'
    }
  },
  {
    id: 'prod-79',
    sku: 'MB-MSI-MPG-B650I-ITX',
    name: 'Mainboard MSI MPG B650I EDGE WIFI (AM5 / Mini-ITX / DDR5 / 2x M.2)',
    brand: 'MSI',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 6290000,
    originalPrice: 6990000,
    discountPercent: 10,
    stock: 6,
    rating: 4.8,
    reviewCount: 12,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Bo mạch chủ Mini-ITX nhỏ gọn 17x17cm chuyên dụng cho các bộ PC SFF cao cấp, tản nhiệt VRM nhôm phay bạc kèm quạt tản M.2 tích hợp.',
    specs: {
      'Socket / Chipset': 'AMD AM5 / B650',
      'Kích thước': 'Mini-ITX',
      'Hỗ trợ RAM': '2 khe DDR5 (Max 96GB)',
      'Lưu trữ': '2x M.2 NVMe (1x Gen4, 1x mặt sau)',
      'Kết nối': 'Wi-Fi 6E, LAN 2.5G, USB-C 20Gbps',
      'Bảo hành': '36 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-80',
    sku: 'MB-ASROCK-B760M-STEEL',
    name: 'Mainboard ASRock B760M Steel Legend WiFi (LGA 1700 / m-ATX / DDR5 / Tản Nhôm Bạc)',
    brand: 'ASRock',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 4190000,
    originalPrice: 4690000,
    discountPercent: 11,
    stock: 15,
    rating: 4.8,
    reviewCount: 33,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Dòng Steel Legend bền bỉ với VRM 12+1+1 phase, giáp M.2 cỡ lớn và khe PCIe Gen 5 bọc thép trong tầm giá dễ tiếp cận.',
    specs: {
      'Socket / Chipset': 'Intel LGA 1700 / B760',
      'Kích thước': 'Micro-ATX',
      'Hỗ trợ RAM': '4 khe DDR5',
      'Lưu trữ': '3x Hyper M.2 PCIe 4.0',
      'Kết nối': 'Wi-Fi 6E, LAN Dragon 2.5G',
      'Bảo hành': '36 tháng chính hãng ASRock'
    }
  },
  {
    id: 'prod-81',
    sku: 'MB-GIGA-Z890-AORUS-ELITE',
    name: 'Mainboard Gigabyte Z890 AORUS ELITE WIFI7 (LGA 1851 / ATX / DDR5 / Thunderbolt 4)',
    brand: 'Gigabyte',
    category: 'mainboard',
    categoryName: 'Mainboard - Bo Mạch Chủ',
    price: 8490000,
    originalPrice: 9290000,
    discountPercent: 9,
    stock: 9,
    rating: 4.9,
    reviewCount: 8,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Nền tảng Z890 thế hệ mới dành cho Intel Core Ultra 200S series với nút tháo lắp nhanh VGA EZ-Latch và Wi-Fi 7 tích hợp.',
    specs: {
      'Socket / Chipset': 'Intel LGA 1851 / Z890',
      'Kích thước': 'ATX',
      'Hỗ trợ RAM': '4 khe DDR5 (Up to 8800+ MT/s)',
      'Lưu trữ': '4x M.2 (1x PCIe 5.0 + 3x PCIe 4.0)',
      'Kết nối': 'Thunderbolt 4, Wi-Fi 7, LAN 2.5Gb',
      'Bảo hành': '36 tháng chính hãng Gigabyte'
    }
  },

  // --- +5 Card Đồ Họa VGA (prod-82 .. prod-86) ---
  {
    id: 'prod-82',
    sku: 'VGA-GIGA-4070TIS-AERO',
    name: 'Card Màn Hình Gigabyte GeForce RTX 4070 Ti SUPER AERO OC 16G (Trắng Bạc / 3 Fan)',
    brand: 'Gigabyte',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 25490000,
    originalPrice: 27490000,
    discountPercent: 7,
    stock: 7,
    rating: 4.9,
    reviewCount: 19,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Phiên bản màu trắng bạc AERO sang trọng sở hữu 16GB VRAM GDDR6X, cân mượt game 4K và tác vụ AI/3D Render.',
    specs: {
      'GPU': 'NVIDIA GeForce RTX 4070 Ti SUPER',
      'Bộ nhớ VRAM': '16GB GDDR6X (256-bit)',
      'Tản nhiệt': 'WINDFORCE 3 quạt xoay đảo chiều',
      'Nguồn yêu cầu': '750W (16-pin 12VHPWR)',
      'Bảo hành': '36 tháng chính hãng Gigabyte'
    }
  },
  {
    id: 'prod-83',
    sku: 'VGA-MSI-4090-SUPRIM-LC',
    name: 'Card Màn Hình MSI GeForce RTX 4090 SUPRIM LIQUID X 24G (Tản Nước AIO 240mm)',
    brand: 'MSI',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 52990000,
    originalPrice: 56990000,
    discountPercent: 7,
    stock: 3,
    rating: 5.0,
    reviewCount: 11,
    featured: true,
    bestSeller: false,
    isNew: false,
    description: 'Siêu card đồ họa 24GB VRAM tích hợp tản nhiệt nước AIO Radiator 240mm giúp nhiệt độ tải nặng cực thấp và vận hành êm ái.',
    specs: {
      'GPU': 'NVIDIA GeForce RTX 4090',
      'Bộ nhớ VRAM': '24GB GDDR6X (384-bit)',
      'Tản nhiệt': 'Hybrid Liquid AIO 240mm + 1 quạt trên card',
      'Nguồn yêu cầu': '850W - 1000W ATX 3.0',
      'Bảo hành': '36 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-84',
    sku: 'VGA-SAPPHIRE-RX7800XT-NITRO',
    name: 'Card Màn Hình Sapphire NITRO+ AMD Radeon RX 7800 XT 16GB GDDR6 Gaming OC',
    brand: 'Sapphire',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 15290000,
    originalPrice: 16990000,
    discountPercent: 10,
    stock: 11,
    rating: 4.9,
    reviewCount: 25,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Mẫu custom RX 7800 XT tốt nhất từ Sapphire với khung nhôm nguyên khối, thanh LED ARGB xuyên suốt và 16GB VRAM cho game 2K.',
    specs: {
      'GPU': 'AMD Radeon RX 7800 XT',
      'Bộ nhớ VRAM': '16GB GDDR6 (256-bit)',
      'Tản nhiệt': 'Tri-X Cooling 3 quạt',
      'Nguồn yêu cầu': '700W (2x 8-pin)',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-85',
    sku: 'VGA-NVIDIA-4070S-FE',
    name: 'Card Màn Hình NVIDIA GeForce RTX 4070 SUPER 12GB Founders Edition (Dual Axial Flow)',
    brand: 'NVIDIA',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 18490000,
    originalPrice: 19990000,
    discountPercent: 8,
    stock: 5,
    rating: 5.0,
    reviewCount: 14,
    featured: true,
    bestSeller: false,
    isNew: false,
    description: 'Thiết kế nguyên khối đặc trưng của NVIDIA với khung chữ X đúc chính xác, kích thước 2-slot nhỏ gọn dễ lắp mọi vỏ case.',
    specs: {
      'GPU': 'NVIDIA GeForce RTX 4070 SUPER',
      'Bộ nhớ VRAM': '12GB GDDR6X (192-bit)',
      'Kích thước': '244mm x 112mm (2-slot)',
      'Nguồn yêu cầu': '650W',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-86',
    sku: 'VGA-ASROCK-RX7600-STEEL',
    name: 'Card Màn Hình ASRock AMD Radeon RX 7600 Steel Legend 8GB OC (3 Fan Trắng)',
    brand: 'ASRock',
    category: 'vga',
    categoryName: 'Card Đồ Họa (VGA)',
    price: 7690000,
    originalPrice: 8490000,
    discountPercent: 9,
    stock: 15,
    rating: 4.7,
    reviewCount: 28,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Card đồ họa Full HD giá tốt với ngoại hình 3 quạt trắng bắt mắt, hỗ trợ AV1 encode và AMD FSR 3 mượt mà.',
    specs: {
      'GPU': 'AMD Radeon RX 7600',
      'Bộ nhớ VRAM': '8GB GDDR6 (128-bit)',
      'Tản nhiệt': '3 quạt Polychrome SYNC RGB',
      'Nguồn yêu cầu': '550W (1x 8-pin)',
      'Bảo hành': '36 tháng chính hãng ASRock'
    }
  },

  // --- +5 Bộ Nhớ RAM (prod-87 .. prod-91) ---
  {
    id: 'prod-87',
    sku: 'RAM-GSKILL-TRIDENTZ5-32GB',
    name: 'RAM Desktop G.SKILL Trident Z5 RGB 32GB (2x16GB) DDR5 6400MHz CL32 Silver',
    brand: 'G.SKILL',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 3790000,
    originalPrice: 4290000,
    discountPercent: 12,
    stock: 18,
    rating: 4.9,
    reviewCount: 31,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Kit RAM DDR5 biểu tượng với tản nhiệt nhôm phay bạc-đen uốn lượn cùng thanh LED RGB mượt mà, tối ưu ép xung Intel XMP 3.0.',
    specs: {
      'Dung lượng': '32GB (2x16GB)',
      'Chuẩn RAM': 'DDR5 6400MHz',
      'Độ trễ': 'CL32-39-39-102',
      'Điện áp': '1.40V (Intel XMP 3.0)',
      'Bảo hành': '36 tháng chính hãng G.SKILL'
    }
  },
  {
    id: 'prod-88',
    sku: 'RAM-CORSAIR-DOMINATOR-64GB-W',
    name: 'RAM Desktop Corsair Dominator Titanium RGB White 64GB (2x32GB) DDR5 6000MHz',
    brand: 'Corsair',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 7490000,
    originalPrice: 8290000,
    discountPercent: 10,
    stock: 8,
    rating: 5.0,
    reviewCount: 12,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Dòng RAM đầu bảng của Corsair thiết kế thanh LED 11 bóng rời có thể tháo thay đổi thanh nóc, dung lượng 64GB cho dựng phim & AI.',
    specs: {
      'Dung lượng': '64GB (2x32GB)',
      'Chuẩn RAM': 'DDR5 6000MHz',
      'Độ trễ': 'CL30',
      'LED': '11 LED Capellix RGB iCUE',
      'Bảo hành': '36 tháng chính hãng Corsair'
    }
  },
  {
    id: 'prod-89',
    sku: 'RAM-GSKILL-FLAREX5-32GB',
    name: 'RAM Desktop G.SKILL Flare X5 32GB (2x16GB) DDR5 6000MHz CL30 AMD EXPO (Low-Profile)',
    brand: 'G.SKILL',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 3390000,
    originalPrice: 3790000,
    discountPercent: 11,
    stock: 22,
    rating: 4.9,
    reviewCount: 39,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Thiết kế chiều cao thấp chỉ 33mm không cấn tản khí tháp đôi và case Mini-ITX, tối ưu độ trễ CL30 chuẩn AMD EXPO.',
    specs: {
      'Dung lượng': '32GB (2x16GB)',
      'Chuẩn RAM': 'DDR5 6000MHz',
      'Độ trễ': 'CL30-38-38-96',
      'Chiều cao': '33mm Low-Profile',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-90',
    sku: 'RAM-TEAM-TFORCE-DELTA-32GB',
    name: 'RAM Desktop TeamGroup T-Force Delta RGB White 32GB (2x16GB) DDR5 6000MHz',
    brand: 'TeamGroup',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 3190000,
    originalPrice: 3590000,
    discountPercent: 11,
    stock: 20,
    rating: 4.8,
    reviewCount: 27,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Cánh tản nhiệt góc rộng 120 độ lấy cảm hứng từ máy bay tàng hình với dải LED RGB cực sáng cho dàn PC tông trắng.',
    specs: {
      'Dung lượng': '32GB (2x16GB)',
      'Chuẩn RAM': 'DDR5 6000MHz',
      'Hỗ trợ': 'Intel XMP 3.0 & AMD EXPO',
      'Màu sắc': 'Trắng RGB',
      'Bảo hành': '36 tháng chính hãng'
    }
  },
  {
    id: 'prod-91',
    sku: 'RAM-KINGSTON-IMPACT-32GB-SO',
    name: 'RAM Laptop Kingston Fury Impact 32GB (2x16GB) DDR5 5600MHz SO-DIMM',
    brand: 'Kingston',
    category: 'ram',
    categoryName: 'Bộ Nhớ RAM',
    price: 3290000,
    originalPrice: 3690000,
    discountPercent: 11,
    stock: 16,
    rating: 4.8,
    reviewCount: 23,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bộ nâng cấp RAM laptop hiệu năng cao tự động ép xung Plug N Play tới 5600MT/s giúp laptop gaming và đồ họa chạy đa nhiệm mượt mà.',
    specs: {
      'Dung lượng': '32GB (2x16GB)',
      'Chuẩn RAM': 'SO-DIMM DDR5 5600MHz (Laptop / Mini PC)',
      'Độ trễ': 'CL40',
      'Điện áp': '1.1V',
      'Bảo hành': '36 tháng chính hãng Kingston'
    }
  },

  // --- +5 Ổ Cứng SSD / HDD (prod-92 .. prod-96) ---
  {
    id: 'prod-92',
    sku: 'SSD-WD-SN850X-2TB-HS',
    name: 'Ổ Cứng SSD WD Black SN850X 2TB M.2 PCIe 4.0 NVMe Có Tản Nhiệt Heatsink (7300MB/s)',
    brand: 'Western Digital',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 4990000,
    originalPrice: 5590000,
    discountPercent: 11,
    stock: 14,
    rating: 4.9,
    reviewCount: 34,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'SSD Gaming dung lượng 2TB kèm sẵn khối tản nhiệt nhôm đúc giúp duy trì tốc độ đọc 7300MB/s không bị tụt xung, tương thích tốt cả PC và PS5.',
    specs: {
      'Dung lượng': '2TB',
      'Chuẩn kết nối': 'M.2 2280 PCIe Gen4 x4 NVMe',
      'Tốc độ đọc / ghi': '7300 MB/s / 6600 MB/s',
      'Tản nhiệt': 'Tích hợp Heatsink nhôm + LED',
      'Bảo hành': '60 tháng chính hãng WD'
    }
  },
  {
    id: 'prod-93',
    sku: 'SSD-KINGSTON-KC3000-1TB',
    name: 'Ổ Cứng SSD Kingston KC3000 1TB M.2 PCIe 4.0 NVMe (Đọc 7000MB/s / Ghi 6000MB/s)',
    brand: 'Kingston',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 2290000,
    originalPrice: 2590000,
    discountPercent: 12,
    stock: 28,
    rating: 4.9,
    reviewCount: 64,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'SSD quốc dân hiệu năng cao sử dụng lớp tản nhiệt nhôm graphene siêu mỏng lắp vừa vặn cho cả laptop mỏng nhẹ và máy bàn.',
    specs: {
      'Dung lượng': '1TB',
      'Chuẩn kết nối': 'M.2 2280 PCIe 4.0 NVMe',
      'Tốc độ đọc / ghi': '7000 MB/s / 6000 MB/s',
      'Độ bền (TBW)': '800 TBW',
      'Bảo hành': '60 tháng chính hãng Kingston'
    }
  },
  {
    id: 'prod-94',
    sku: 'SSD-SAMSUNG-870EVO-1TB',
    name: 'Ổ Cứng SSD Samsung 870 EVO 1TB 2.5 inch SATA III (Đọc 560MB/s / Ghi 530MB/s)',
    brand: 'Samsung',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 2390000,
    originalPrice: 2690000,
    discountPercent: 11,
    stock: 24,
    rating: 4.9,
    reviewCount: 51,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Ổ SSD 2.5 inch SATA bền bỉ nhất thị trường để nâng cấp cho PC, laptop đời cũ hoặc mở rộng kho lưu trữ game thứ hai.',
    specs: {
      'Dung lượng': '1TB',
      'Chuẩn kết nối': '2.5 inch SATA III 6Gb/s',
      'Tốc độ đọc / ghi': '560 MB/s / 530 MB/s',
      'Độ bền (TBW)': '600 TBW',
      'Bảo hành': '60 tháng chính hãng Samsung'
    }
  },
  {
    id: 'prod-95',
    sku: 'SSD-SAMSUNG-T7SHIELD-1TB',
    name: 'Ổ Cứng SSD Di Động Samsung T7 Shield 1TB USB 3.2 Gen 2 (Chống Nước & Chống Sốc IP65)',
    brand: 'Samsung',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 2790000,
    originalPrice: 3190000,
    discountPercent: 13,
    stock: 15,
    rating: 4.8,
    reviewCount: 28,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Ổ cứng gắn ngoài bọc cao su đàn hồi chống rơi từ độ cao 3m và kháng nước bụi IP65, tốc độ truyền 1050MB/s cho nhiếp ảnh & quay phim.',
    specs: {
      'Dung lượng': '1TB',
      'Chuẩn giao tiếp': 'USB 3.2 Gen 2 (10Gbps) Type-C',
      'Tốc độ đọc / ghi': '1050 MB/s / 1000 MB/s',
      'Độ bền': 'IP65 chống bụi nước, chống rơi 3m',
      'Bảo hành': '36 tháng chính hãng Samsung'
    }
  },
  {
    id: 'prod-96',
    sku: 'HDD-SEAGATE-BARRACUDA-2TB',
    name: 'Ổ Cứng HDD Seagate BarraCuda 2TB 3.5 inch SATA III 7200RPM 256MB Cache',
    brand: 'Seagate',
    category: 'ssd',
    categoryName: 'Ổ Cứng SSD / HDD',
    price: 1590000,
    originalPrice: 1790000,
    discountPercent: 11,
    stock: 30,
    rating: 4.7,
    reviewCount: 44,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Ổ cứng cơ 3.5 inch dung lượng lớn chi phí tiết kiệm để lưu trữ tài liệu, phim ảnh và sao lưu dự phòng trên máy tính bàn.',
    specs: {
      'Dung lượng': '2TB',
      'Kích thước / Chuẩn': '3.5 inch SATA III 6Gb/s',
      'Tốc độ vòng quay': '7200 RPM',
      'Bộ nhớ đệm': '256MB Cache',
      'Bảo hành': '24 tháng chính hãng Seagate'
    }
  },

  // --- +5 Màn Hình (prod-97 .. prod-101) ---
  {
    id: 'prod-97',
    sku: 'MON-SAMSUNG-ODYSSEY-G5-34',
    name: 'Màn Hình Cong Gaming Samsung Odyssey G5 G55T 34 inch Ultrawide WQHD 165Hz 1ms',
    brand: 'Samsung',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 8990000,
    originalPrice: 10490000,
    discountPercent: 14,
    stock: 9,
    rating: 4.8,
    reviewCount: 26,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'Màn hình cong 1000R tỉ lệ siêu rộng 21:9 ôm trọn tầm nhìn, tăng lợi thế trong game đua xe, nhập vai và đa nhiệm nhiều cửa sổ.',
    specs: {
      'Kích thước': '34 inch Cong 1000R (21:9)',
      'Độ phân giải': 'UWQHD (3440 x 1440)',
      'Tần số quét / Phản hồi': '165Hz / 1ms (MPRT)',
      'Công nghệ': 'AMD FreeSync Premium, HDR10',
      'Bảo hành': '24 tháng chính hãng Samsung'
    }
  },
  {
    id: 'prod-98',
    sku: 'MON-ASUS-ROG-PG27AQDM',
    name: 'Màn Hình Gaming ASUS ROG Swift OLED PG27AQDM 27 inch 2K QHD 240Hz 0.03ms',
    brand: 'ASUS',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 21990000,
    originalPrice: 24490000,
    discountPercent: 10,
    stock: 5,
    rating: 5.0,
    reviewCount: 15,
    featured: true,
    bestSeller: false,
    isNew: true,
    description: 'Tấm nền OLED cao cấp cho màu đen sâu tuyệt đối, độ phản hồi 0.03ms gần như tức thì và độ phủ màu 99% DCI-P3.',
    specs: {
      'Kích thước': '26.5 inch OLED Phẳng',
      'Độ phân giải': 'QHD (2560 x 1440)',
      'Tần số quét / Phản hồi': '240Hz / 0.03ms GTG',
      'Độ phủ màu': '99% DCI-P3, Delta E < 2',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },
  {
    id: 'prod-99',
    sku: 'MON-LG-ERGO-27UN880',
    name: 'Màn Hình Đồ Họa LG UltraFine Ergo 27UN880-B 27 inch 4K UHD IPS USB-C 60W (Kèm Tay Đỡ)',
    brand: 'LG',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 11490000,
    originalPrice: 12990000,
    discountPercent: 12,
    stock: 8,
    rating: 4.9,
    reviewCount: 23,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Đi kèm sẵn cánh tay đỡ C-Clamp công thái học xoay gập linh hoạt giải phóng mặt bàn, hỗ trợ 1 cáp USB-C xuất hình và sạc laptop 60W.',
    specs: {
      'Kích thước': '27 inch IPS 4K UHD (3840 x 2160)',
      'Độ phủ màu': '99% sRGB, HDR10',
      'Chân đế': 'LG Ergo Arm kẹp bàn xoay 280°',
      'Kết nối': 'USB-C (PD 60W), 2x HDMI, DisplayPort',
      'Bảo hành': '24 tháng chính hãng LG'
    }
  },
  {
    id: 'prod-100',
    sku: 'MON-MSI-G244F-E2',
    name: 'Màn Hình Gaming MSI G244F E2 24 inch FHD Rapid IPS 180Hz 1ms',
    brand: 'MSI',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 3290000,
    originalPrice: 3790000,
    discountPercent: 13,
    stock: 25,
    rating: 4.8,
    reviewCount: 49,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Màn hình gaming phổ thông tấm nền Rapid IPS 180Hz cho màu sắc tươi tắn và chuyển động mượt mà khi chơi game bắn súng FPS.',
    specs: {
      'Kích thước': '23.8 inch Rapid IPS Phẳng',
      'Độ phân giải': 'Full HD (1920 x 1080)',
      'Tần số quét / Phản hồi': '180Hz / 1ms GTG',
      'Cổng kết nối': '2x HDMI 2.0b, 1x DisplayPort 1.2a',
      'Bảo hành': '24 tháng chính hãng MSI'
    }
  },
  {
    id: 'prod-101',
    sku: 'MON-SAMSUNG-SMART-M8-32W',
    name: 'Màn Hình Thông Minh Samsung Smart Monitor M8 M80D 32 inch 4K UHD USB-C Trắng (Kèm Camera)',
    brand: 'Samsung',
    category: 'man-hinh',
    categoryName: 'Màn Hình Máy Tính',
    price: 13490000,
    originalPrice: 15490000,
    discountPercent: 13,
    stock: 10,
    rating: 4.8,
    reviewCount: 17,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Màn hình 4K khung trắng tối giản tích hợp sẵn hệ điều hành Tizen xem Netflix/YouTube độc lập, loa ngoài và webcam từ tính SlimFit.',
    specs: {
      'Kích thước': '32 inch 4K UHD (3840 x 2160)',
      'Tính năng thông minh': 'Smart TV Apps, AirPlay 2, DeX không dây',
      'Kết nối': 'USB-C (Sạc 65W), HDMI, Wi-Fi, Bluetooth',
      'Phụ kiện': 'Webcam SlimFit từ tính + Remote',
      'Bảo hành': '24 tháng chính hãng Samsung'
    }
  },

  // --- +5 Chuột (phu-kien) (prod-102 .. prod-106) ---
  {
    id: 'prod-102',
    sku: 'GEAR-MOUSE-GPX-SUPERLIGHT2',
    name: 'Chuột Gaming Không Dây Logitech G PRO X SUPERLIGHT 2 LIGHTSPEED 60g (Magenta / Hồng)',
    brand: 'Logitech',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 3490000,
    originalPrice: 3890000,
    discountPercent: 10,
    stock: 15,
    rating: 5.0,
    reviewCount: 44,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Chuột thi đấu Esports hàng đầu thế giới nặng chỉ 60g với switch quang cơ Lightforce và cảm biến HERO 2 hỗ trợ polling rate 4000Hz.',
    specs: {
      'Cảm biến': 'HERO 2 (32.000 DPI)',
      'Trọng lượng': '60g siêu nhẹ',
      'Kết nối': 'LIGHTSPEED Wireless / USB-C',
      'Pin': 'Lên đến 95 giờ liên tục',
      'Bảo hành': '24 tháng chính hãng Logitech'
    }
  },
  {
    id: 'prod-103',
    sku: 'GEAR-MOUSE-LOGI-MXMASTER3S',
    name: 'Chuột Văn Phòng Không Dây Logitech MX Master 3S Silent (Con Lăn MagSpeed / 8K DPI)',
    brand: 'Logitech',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2490000,
    originalPrice: 2790000,
    discountPercent: 11,
    stock: 18,
    rating: 4.9,
    reviewCount: 61,
    featured: true,
    bestSeller: true,
    isNew: false,
    description: 'Chuột công thái học số 1 cho lập trình viên, designer và văn phòng với nút bấm siêu êm, cuộn ngang ngón cái và chuyển đổi 3 thiết bị.',
    specs: {
      'Cảm biến': 'Darkfield 8000 DPI (chạy được trên mặt kính)',
      'Cuộn': 'MagSpeed điện từ + Con lăn ngang ngón cái',
      'Kết nối': 'Bluetooth / Logi Bolt (3 thiết bị)',
      'Sạc': 'USB-C (Pin tới 70 ngày)',
      'Bảo hành': '12 tháng chính hãng Logitech'
    }
  },
  {
    id: 'prod-104',
    sku: 'GEAR-MOUSE-PULSAR-X2V2',
    name: 'Chuột Gaming Siêu Nhẹ Pulsar X2V2 Wireless (53g / PAW3395 / Optical Switch)',
    brand: 'Pulsar',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2190000,
    originalPrice: 2490000,
    discountPercent: 12,
    stock: 12,
    rating: 4.8,
    reviewCount: 23,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Chuột gaming đối xứng tối ưu kiểu cầm Claw và Fingertip với trọng lượng siêu nhẹ 53g, mắt đọc PixArt PAW3395 chuẩn xác.',
    specs: {
      'Cảm biến': 'PixArt PAW3395 (26.000 DPI)',
      'Trọng lượng': '53g',
      'Switch': 'Optical Switch không bị double-click',
      'Kết nối': 'Wireless 2.4GHz / USB-C',
      'Bảo hành': '12 tháng chính hãng'
    }
  },
  {
    id: 'prod-105',
    sku: 'GEAR-MOUSE-RAZER-BASILISK-V3P',
    name: 'Chuột Gaming Không Dây Razer Basilisk V3 Pro RGB (Focus Pro 30K / Đế Sạc Chroma)',
    brand: 'Razer',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 3690000,
    originalPrice: 4190000,
    discountPercent: 12,
    stock: 9,
    rating: 4.9,
    reviewCount: 20,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Chuột công thái học đa năng 11 nút lập trình, con lăn 4 chiều Smart-Reel tự động chuyển chế độ cuộn trơn cùng 13 vùng LED Chroma RGB.',
    specs: {
      'Cảm biến': 'Razer Focus Pro 30K Optical',
      'Switch': 'Razer Optical Gen-3',
      'Con lăn': 'HyperScroll Tilt Wheel 4 chiều',
      'Kết nối': 'HyperSpeed Wireless / Bluetooth / USB-C',
      'Bảo hành': '24 tháng chính hãng Razer'
    }
  },
  {
    id: 'prod-106',
    sku: 'GEAR-MOUSE-ASUS-HARPE-ACE',
    name: 'Chuột Gaming Không Dây ASUS ROG Harpe Ace Aim Lab Edition (54g / 36K DPI / 3 Mode)',
    brand: 'ASUS',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2590000,
    originalPrice: 2990000,
    discountPercent: 13,
    stock: 11,
    rating: 4.8,
    reviewCount: 18,
    featured: false,
    bestSeller: false,
    isNew: true,
    description: 'Phát triển cùng Aim Lab dành riêng cho game thủ FPS với vỏ nylon sinh học siêu nhẹ 54g và cảm biến ROG AimPoint 36.000 DPI.',
    specs: {
      'Cảm biến': 'ROG AimPoint 36.000 DPI',
      'Trọng lượng': '54g',
      'Kết nối': '3 Mode: 2.4GHz / Bluetooth / USB-C',
      'Switch': 'ROG Micro Switch 70 triệu lần nhấn',
      'Bảo hành': '24 tháng chính hãng ASUS'
    }
  },

  // --- +5 Bàn Phím (phu-kien) (prod-107 .. prod-111) ---
  {
    id: 'prod-107',
    sku: 'GEAR-KEY-WOOTING-60HE',
    name: 'Bàn Phím Cơ Gaming Wooting 60HE+ Rapid Trigger (Magnetic Hall Effect / 60% Esports)',
    brand: 'Wooting',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 4990000,
    originalPrice: 5490000,
    discountPercent: 9,
    stock: 7,
    rating: 5.0,
    reviewCount: 37,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Bàn phím nam châm huyền thoại cho Valorant & CS2 hỗ trợ Rapid Trigger nhận và nhả phím tức thì ở mức 0.1mm, chỉnh điểm nhận phím từng nút.',
    specs: {
      'Bố cục phím': '60% (61 phím)',
      'Switch': 'Lekker L60 Hall Effect (Từ tính)',
      'Tính năng': 'Rapid Trigger 0.1mm, Dynamic Keystroke',
      'Kết nối': 'USB-C 8000Hz Polling Rate (kèm dây bện)',
      'Bảo hành': '24 tháng chính hãng'
    }
  },
  {
    id: 'prod-108',
    sku: 'GEAR-KEY-AKKO-ALICE-PRO',
    name: 'Bàn Phím Cơ Công Thái Học AKKO ACR Pro Alice Plus (Layout Alice Chia Đôi / Gasket Mount)',
    brand: 'AKKO',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2290000,
    originalPrice: 2590000,
    discountPercent: 12,
    stock: 10,
    rating: 4.8,
    reviewCount: 21,
    featured: false,
    bestSeller: false,
    isNew: false,
    description: 'Bố cục phím công thái học Alice nghiêng tự nhiên theo góc cổ tay giúp gõ phím cả ngày không mỏi, vỏ CNC Acrylic mờ tán LED đẹp mắt.',
    specs: {
      'Bố cục phím': 'Alice 68 phím chia đôi',
      'Cấu trúc': 'Gasket Mount + Hotswap 5-pin',
      'Keycap': 'PBT Double-shot ASA Profile',
      'Kết nối': 'USB Type-C (Cáp xoắn đi kèm)',
      'Bảo hành': '12 tháng chính hãng AKKO'
    }
  },
  {
    id: 'prod-109',
    sku: 'GEAR-KEY-CORSAIR-K70-CORE',
    name: 'Bàn Phím Cơ Fullsize Corsair K70 CORE RGB Mechanical (MLX Red Linear / Có Núm Xoay)',
    brand: 'Corsair',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2190000,
    originalPrice: 2490000,
    discountPercent: 12,
    stock: 14,
    rating: 4.7,
    reviewCount: 26,
    featured: false,
    bestSeller: true,
    isNew: false,
    description: 'Bàn phím Fullsize 104 phím đầy đủ Numpad kèm 2 lớp tiêu âm tích hợp, switch MLX Red pre-lubed và núm xoay đa năng điều chỉnh qua iCUE.',
    specs: {
      'Bố cục phím': 'Fullsize 100% (104 phím + Núm xoay)',
      'Switch': 'Corsair MLX Red Linear (Pre-lubed)',
      'Mặt trên': 'Nhôm phay chắc chắn + 2 lớp foam tiêu âm',
      'Kết nối': 'USB Type-A 1000Hz',
      'Bảo hành': '24 tháng chính hãng Corsair'
    }
  },
  {
    id: 'prod-110',
    sku: 'GEAR-KEY-NUPHY-AIR75-V2',
    name: 'Bàn Phím Cơ Siêu Mỏng NuPhy Air75 V2 Low-Profile 3 Mode (QMK/VIA / 1000Hz / Mac & Win)',
    brand: 'NuPhy',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2890000,
    originalPrice: 3290000,
    discountPercent: 12,
    stock: 12,
    rating: 4.9,
    reviewCount: 33,
    featured: true,
    bestSeller: true,
    isNew: true,
    description: 'Bàn phím cơ Low-Profile siêu mỏng nhẹ dễ bỏ balo mang đi làm, hỗ trợ QMK/VIA và polling rate 1000Hz qua receiver 2.4GHz.',
    specs: {
      'Bố cục phím': '75% Low-Profile (84 phím)',
      'Kết nối': '3 Mode: 2.4GHz (1000Hz) / Bluetooth 5.1 / USB-C',
      'Pin': '4000mAh (lên tới 220 giờ tắt LED)',
      'Tương thích': 'macOS & Windows',
      'Bảo hành': '12 tháng chính hãng'
    }
  },
  {
    id: 'prod-111',
    sku: 'GEAR-KEY-MONSGEEK-M1W-V3',
    name: 'Bàn Phím Cơ Nhôm CNC MonsGeek M1W V3 HE/SP 75% 3 Mode (Khung Nhôm 1.7kg / Núm Xoay)',
    brand: 'MonsGeek',
    category: 'phu-kien',
    categoryName: 'Bàn Phím, Chuột & Phụ Kiện',
    price: 2690000,
    originalPrice: 2990000,
    discountPercent: 10,
    stock: 13,
    rating: 4.9,
    reviewCount: 29,
    featured: false,
    bestSeller: true,
    isNew: true,
    description: 'Bàn phím cơ custom khung nhôm CNC nguyên khối nặng đầm tay cho âm gõ trầm ấm đặc trưng cùng pin 6000mAh bền bỉ.',
    specs: {
      'Bố cục phím': '75% (82 phím + 1 Núm xoay)',
      'Vật liệu': 'Nhôm CNC 6063 nguyên khối',
      'Cấu trúc': 'Gasket Mount + Hotswap 5-pin RGB mạch xuôi',
      'Pin': '6000mAh (3 Mode Wireless)',
      'Bảo hành': '12 tháng chính hãng'
    }
  }
];

// Gán đồng bộ hình dáng, bảng màu, đường dẫn SVG riêng và fallback data URI cho cả 111 sản phẩm
(function assignDistinctProductVisuals(products) {
  const groupCounters = {};
  products.forEach((p, index) => {
    const group = resolveVisualGroup(p);
    const localIdx = groupCounters[group] || 0;
    groupCounters[group] = localIdx + 1;

    p._shapeVariant = localIdx;
    p._paletteIndex = (localIdx * 3 + index) % PRODUCT_PALETTES.length;
    p.image = `/assets/images/products/${p.sku.toLowerCase()}.jpg`;
    p.fallbackImage = createProductDataUri(p, index);
    p.gallery = [p.image];
  });
})(INITIAL_PRODUCTS);

const INITIAL_USERS = [
  {
    id: 'usr-admin-01',
    email: 'admin@webbanmt.vn',
    username: 'admin',
    passwordHash: 'admin123', // Demo simulation only
    fullName: 'Quản Trị Viên Hệ Thống',
    phone: '0901234567',
    address: 'Trụ sở TechGear, Tầng 8 Tòa nhà Công Nghệ, Cầu Giấy, Hà Nội',
    role: 'admin',
    status: 'active',
    createdAt: '2026-01-10T08:00:00Z'
  },
  {
    id: 'usr-cust-01',
    email: 'khachhang@gmail.com',
    username: 'user1',
    passwordHash: '123456',
    fullName: 'Nguyễn Văn An',
    phone: '0912345678',
    address: 'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội',
    role: 'customer',
    status: 'active',
    createdAt: '2026-02-15T10:30:00Z'
  },
  {
    id: 'usr-cust-02',
    email: 'tranbinh@gmail.com',
    username: 'tranbinh',
    passwordHash: '123456',
    fullName: 'Trần Thanh Bình',
    phone: '0987654321',
    address: 'Tòa nhà Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
    role: 'customer',
    status: 'active',
    createdAt: '2026-03-01T14:15:00Z'
  }
];

const PRODUCT_IMAGE_BY_ID = Object.fromEntries(INITIAL_PRODUCTS.map(p => [p.id, p.image]));

const INITIAL_ORDERS = [
  {
    id: 'ORD-8821',
    userId: 'usr-cust-01',
    customerName: 'Nguyễn Văn An',
    customerEmail: 'khachhang@gmail.com',
    customerPhone: '0912345678',
    shippingAddress: 'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội',
    orderNote: 'Giao giờ hành chính, gọi trước 15 phút giúp mình.',
    paymentMethod: 'COD', // COD or VNPAY
    paymentStatus: 'paid', // pending or paid
    orderStatus: 'da_giao', // cho_xac_nhan, dang_giao, da_giao, da_huy
    items: [
      {
        productId: 'prod-02',
        name: 'Apple MacBook Air 15 inch M2 2023 (16GB RAM / 512GB SSD / Midnight)',
        price: 35490000,
        quantity: 1,
        image: PRODUCT_IMAGE_BY_ID['prod-02'],
        subtotal: 35490000
      },
      {
        productId: 'prod-14',
        name: 'Chuột Gaming Không Dây Logitech G502 X PLUS Wireless LIGHTSPEED RGB Hero 25K',
        price: 2990000,
        quantity: 1,
        image: PRODUCT_IMAGE_BY_ID['prod-14'],
        subtotal: 2990000
      }
    ],
    subtotal: 38480000,
    shippingFee: 0,
    total: 38480000,
    createdAt: '2026-10-20T09:15:00Z',
    deliveredAt: '2026-10-22T14:30:00Z'
  },
  {
    id: 'ORD-8822',
    userId: 'usr-cust-01',
    customerName: 'Nguyễn Văn An',
    customerEmail: 'khachhang@gmail.com',
    customerPhone: '0912345678',
    shippingAddress: 'Số 123 Đường Cầu Giấy, Phường Dịch Vọng, Quận Cầu Giấy, Hà Nội',
    orderNote: 'Đóng gói bọc bóng xốp cẩn thận.',
    paymentMethod: 'VNPAY',
    paymentStatus: 'paid',
    orderStatus: 'dang_giao',
    items: [
      {
        productId: 'prod-09',
        name: 'Màn Hình Gaming LG UltraGear 27GR75Q-B 27 inch 2K QHD IPS 165Hz 1ms sRGB 99%',
        price: 5790000,
        quantity: 1,
        image: PRODUCT_IMAGE_BY_ID['prod-09'],
        subtotal: 5790000
      }
    ],
    subtotal: 5790000,
    shippingFee: 0,
    total: 5790000,
    transactionNo: 'VNP14299831',
    createdAt: '2026-10-25T11:00:00Z'
  },
  {
    id: 'ORD-8823',
    userId: 'usr-cust-02',
    customerName: 'Trần Thanh Bình',
    customerEmail: 'tranbinh@gmail.com',
    customerPhone: '0987654321',
    shippingAddress: 'Tòa nhà Landmark 81, 720A Điện Biên Phủ, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh',
    orderNote: 'Xuất hóa đơn công ty nếu có.',
    paymentMethod: 'COD',
    paymentStatus: 'pending',
    orderStatus: 'cho_xac_nhan',
    items: [
      {
        productId: 'prod-04',
        name: 'PC Gaming TechGear Ultra i7 14700F / RTX 4070 Super 12GB / 32GB RAM DDR5 / 1TB NVMe / Tản Nước AIO 360',
        price: 38890000,
        quantity: 1,
        image: PRODUCT_IMAGE_BY_ID['prod-04'],
        subtotal: 38890000
      }
    ],
    subtotal: 38890000,
    shippingFee: 0,
    total: 38890000,
    createdAt: '2026-10-26T08:30:00Z'
  }
];

// Attach data seeds to window for rock-solid availability across the frontend
if (typeof window !== 'undefined') {
  window.DATA_CATEGORIES = INITIAL_CATEGORIES;
  window.INITIAL_CATEGORIES = INITIAL_CATEGORIES;
  window.DATA_PRODUCTS = INITIAL_PRODUCTS;
  window.INITIAL_PRODUCTS = INITIAL_PRODUCTS;
  window.DATA_USERS = INITIAL_USERS;
  window.INITIAL_USERS = INITIAL_USERS;
  window.DATA_ORDERS = INITIAL_ORDERS;
  window.INITIAL_ORDERS = INITIAL_ORDERS;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    INITIAL_CATEGORIES,
    INITIAL_PRODUCTS,
    INITIAL_USERS,
    INITIAL_ORDERS,
    createProductSvg,
    createProductDataUri,
    createTechPlaceholder,
    ProductVisuals
  };
}
