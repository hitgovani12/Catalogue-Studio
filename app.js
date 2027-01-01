/* =========================================================
   CATALOGUE STUDIO v2 — CORE APPLICATION LOGIC
   WhatsApp QR • MRP Offers • Watermarks • CSV Import • PWA
   ========================================================= */

const PAPER_SIZES = {
  A4:     { name: 'A4',            w: 210, h: 297 },
  A3:     { name: 'A3',            w: 297, h: 420 },
  A5:     { name: 'A5',            w: 148, h: 210 },
  B4:     { name: 'B4',            w: 250, h: 353 },
  B5:     { name: 'B5',            w: 176, h: 250 },
  FS:     { name: 'Foolscap (FS)', w: 216, h: 343 },
  Legal:  { name: 'Legal',         w: 216, h: 356 },
  Letter: { name: 'Letter',        w: 216, h: 279 }
};

const THEMES = [
  { id: 'corporate',  name: 'Classic Corporate', desc: 'Navy & Slate',       swatches: ['#ffffff', '#1e3a8a', '#f1f5f9'] },
  { id: 'monochrome', name: 'Pure Monochrome',   desc: 'Strict B&W Print',   swatches: ['#ffffff', '#000000', '#000000'] },
  { id: 'luxury',     name: 'Royal Luxury',      desc: 'Charcoal & Gold',    swatches: ['#141417', '#c8a24a', '#1f1f24'] },
  { id: 'minimal',    name: 'Modern Minimal',    desc: 'Emerald & Airy',     swatches: ['#ffffff', '#0f766e', '#e4e4e7'] },
  { id: 'vibrant',    name: 'Vibrant Retail',    desc: 'Terracotta & Cream', swatches: ['#fffcf8', '#c2410c', '#fff4eb'] },
  { id: 'industrial', name: 'Industrial Pro',    desc: 'Slate & Amber',      swatches: ['#ffffff', '#d97706', '#1e293b'] }
];

// =========================================================
// IndexedDB Storage Helper
// =========================================================
const DB_NAME = 'CatalogueStudioDB';
const DB_VERSION = 1;
const STORE_NAME = 'catalogues';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAll() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbDelete(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// =========================================================
// QR Code Generator (100% Client-Side Data URL — No CORS)
// =========================================================
const qrCache = new Map();
function generateQrDataUrl(text) {
  if (!text) return '';
  if (qrCache.has(text)) return qrCache.get(text);
  if (typeof window.qrcode === 'function') {
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const dataUrl = qr.createDataURL(6, 4);
      qrCache.set(text, dataUrl);
      return dataUrl;
    } catch (e) {
      console.warn('QR generation error:', e);
    }
  }
  return '';
}

function cleanWhatsappDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return '91' + digits;
  return digits;
}

function buildWhatsappUrl(phone, message) {
  const digits = cleanWhatsappDigits(phone);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// =========================================================
// Price / MRP Discount Calculator
// =========================================================
function parseNumericPrice(val) {
  const cleaned = String(val || '').replace(/,/g, '').trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return parseFloat(cleaned);
}

function computeDiscountPct(mrpStr, priceStr) {
  const m = parseNumericPrice(mrpStr);
  const p = parseNumericPrice(priceStr);
  if (m && p && m > p) {
    return Math.round(((m - p) / m) * 100);
  }
  return 0;
}

// =========================================================
// State Factories
// =========================================================
function createBlankCatalogue() {
  return {
    id: 'cat_' + Date.now(),
    updatedAt: Date.now(),
    companyName: '',
    catalogueTitle: 'Product Catalogue 2026',
    catalogueSubtitle: '',
    offerValidTill: '',
    logo: '',
    includeCover: true,
    includeToc: false,
    includePhotoGallery: true,
    includeBackCover: true,
    productPhotoHeight: 75,
    galleryTitle: 'All Product Photos Gallery',
    galleryPhotoSize: 52,
    galleryColumns: 3,
    galleryShowCaptions: true,
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    contactWebsite: '',
    contactAddress: '',
    upiId: '',
    gstin: '',
    showWhatsappQr: true,
    showProductWaBtn: true,
    gstNote: '',
    termsText: '',
    watermarkEnabled: false,
    watermarkText: '',
    watermarkStyle: 'diagonal',
    watermarkOpacity: 28,
    theme: 'corporate',
    customAccent: '',
    paperSize: 'A4',
    orientation: 'portrait',
    productsPerPage: 1,
    currency: '₹',
    globalShowPrices: 'show',
    pdfQuality: 'hd',
    products: []
  };
}

function createSampleSvgDataUrl(label, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="600" height="450" fill="url(#g)"/>
    <rect x="40" y="40" width="520" height="370" rx="18" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.35)" stroke-width="2"/>
    <text x="300" y="218" text-anchor="middle" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="27" font-weight="700">${label}</text>
    <text x="300" y="255" text-anchor="middle" fill="rgba(255,255,255,0.85)" font-family="Inter,Arial,sans-serif" font-size="16">Sample Product Image</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function createDemoCatalogue() {
  return {
    ...createBlankCatalogue(),
    id: 'cat_demo_' + Date.now(),
    companyName: 'Shreeji Thermo Plast',
    catalogueTitle: 'Wholesale Product Catalogue',
    catalogueSubtitle: 'Heavy-Duty Insulated Water Jugs & Commercial Coolers — Pan-India Supply',
    offerValidTill: 'Pre-Season Dealer Offer Valid Till 31 March 2026',
    includeCover: true,
    includeToc: true,
    includeBackCover: true,
    contactName: 'Rajesh Patel',
    contactPhone: '+91 98765 43210',
    contactEmail: 'sales@shreejithermoplast.in',
    contactWebsite: 'www.shreejithermoplast.in',
    contactAddress: 'GIDC Industrial Estate, Odhav, Ahmedabad, Gujarat - 382415',
    upiId: 'shreejithermo@okicici',
    gstin: '24AABCS1429B1Z5',
    gstNote: 'Prices are exclusive of GST. GST extra as applicable.',
    termsText: '1. Dispatch within 24–48 hours of order confirmation.\n2. Transport & forwarding charges extra at actuals.\n3. Custom screen-printing available on bulk orders (100+ pcs).',
    watermarkEnabled: true,
    watermarkText: 'SHREEJI THERMO PLAST',
    watermarkStyle: 'diagonal',
    watermarkOpacity: 26,
    products: [
      {
        id: 'prod_1',
        name: '20L Aqua Fresh Insulated Water Camper',
        category: 'Insulated Campers',
        mrp: '650',
        price: '485',
        unit: 'per piece (MOQ 24)',
        images: [
          createSampleSvgDataUrl('Front View — 20L Camper', '#1e3a8a', '#3b82f6'),
          createSampleSvgDataUrl('Leak-Proof Tap Detail', '#0f766e', '#14b8a6'),
          createSampleSvgDataUrl('Wide Mouth Lid & Handle', '#334155', '#64748b'),
          createSampleSvgDataUrl('PUF Insulation Layer', '#1d4ed8', '#60a5fa'),
          createSampleSvgDataUrl('Color Variants Pack', '#4338ca', '#818cf8')
        ],
        description: '<p>Engineered with <b>high-density PUF insulation</b> to keep drinking water chilled for up to 18 hours in peak Indian summers. Manufactured using 100% food-grade virgin polypropylene.</p><ul><li>Heavy-duty unbreakable outer body & ergonomic grip handle</li><li>Leak-proof push tap with quick-flow valve</li><li>Ideal for offices, events, caterers, and retail distribution</li></ul>',
        tables: [
          {
            title: 'Technical Specifications',
            headers: ['Specification', 'Details'],
            rows: [
              ['Capacity', '20 Litres (Also available in 17L)'],
              ['Material', '100% Food-Grade Virgin PP + PUF'],
              ['Available Colors', 'Royal Blue, Sea Green, Red'],
              ['Master Carton Packing', '6 Pieces per Polybag / Box']
            ]
          },
          {
            title: 'Bulk Pricing Slab',
            headers: ['Order Qty', 'Rate / Pc', 'Dispatch Time'],
            rows: [
              ['24 – 100 Pcs', '₹485', '24 Hours'],
              ['101 – 500 Pcs', '₹460', '2–3 Days'],
              ['500+ Pcs', 'Custom Quote', '3–5 Days']
            ]
          }
        ]
      },
      {
        id: 'prod_2',
        name: '17L Blackberry Insulated Water Jug',
        category: 'Insulated Campers',
        mrp: '560',
        price: '420',
        unit: 'per piece (MOQ 24)',
        images: [
          createSampleSvgDataUrl('17L Blackberry Jug', '#4c1d95', '#7c3aed'),
          createSampleSvgDataUrl('Heavy Ring Base', '#312e81', '#4f46e5'),
          createSampleSvgDataUrl('Food-Grade Cap (Buch)', '#1e293b', '#475569'),
          createSampleSvgDataUrl('Filter & Tap Assembly', '#065f46', '#059669')
        ],
        description: '<p>Compact 17-litre daily-use insulated water jug with reinforced base ring and easy-pour food-grade tap.</p>',
        tables: [
          {
            title: 'Specifications',
            headers: ['Attribute', 'Details'],
            rows: [
              ['Capacity', '17 Litres'],
              ['Ring Option', 'Available With Ring & Without Ring'],
              ['Warranty', '6 Months Tap Replacement']
            ]
          }
        ]
      }
    ]
  };
}

let state = createDemoCatalogue();
let editingProductId = null;
let modalImages = [];
let modalTables = [];
let currentZoom = 0.7;
let deferredInstallPrompt = null;

// =========================================================
// DOM References
// =========================================================
const els = {
  saveStatus: document.getElementById('saveStatus'),
  savedCount: document.getElementById('savedCount'),
  productCountTab: document.getElementById('productCountTab'),
  btnInstallApp: document.getElementById('btnInstallApp'),
  logoPreviewImg: document.getElementById('logoPreviewImg'),
  logoPreviewBox: document.getElementById('logoPreviewBox'),
  logoInput: document.getElementById('logoInput'),
  btnRemoveLogo: document.getElementById('btnRemoveLogo'),
  companyName: document.getElementById('companyName'),
  catalogueTitle: document.getElementById('catalogueTitle'),
  catalogueSubtitle: document.getElementById('catalogueSubtitle'),
  offerValidTill: document.getElementById('offerValidTill'),
  includeCover: document.getElementById('includeCover'),
  includeToc: document.getElementById('includeToc'),
  includePhotoGallery: document.getElementById('includePhotoGallery'),
  includePhotoGalleryDesign: document.getElementById('includePhotoGalleryDesign'),
  includeBackCover: document.getElementById('includeBackCover'),
  productPhotoHeight: document.getElementById('productPhotoHeight'),
  prodPhotoHeightVal: document.getElementById('prodPhotoHeightVal'),
  photoGalleryOptions: document.getElementById('photoGalleryOptions'),
  galleryTitle: document.getElementById('galleryTitle'),
  galleryPhotoSize: document.getElementById('galleryPhotoSize'),
  galleryPhotoSizeVal: document.getElementById('galleryPhotoSizeVal'),
  galleryColumns: document.getElementById('galleryColumns'),
  galleryShowCaptions: document.getElementById('galleryShowCaptions'),
  contactName: document.getElementById('contactName'),
  contactPhone: document.getElementById('contactPhone'),
  contactEmail: document.getElementById('contactEmail'),
  contactWebsite: document.getElementById('contactWebsite'),
  contactAddress: document.getElementById('contactAddress'),
  upiId: document.getElementById('upiId'),
  gstin: document.getElementById('gstin'),
  showWhatsappQr: document.getElementById('showWhatsappQr'),
  showProductWaBtn: document.getElementById('showProductWaBtn'),
  gstNote: document.getElementById('gstNote'),
  termsText: document.getElementById('termsText'),
  themeGrid: document.getElementById('themeGrid'),
  customAccent: document.getElementById('customAccent'),
  btnResetAccent: document.getElementById('btnResetAccent'),
  watermarkEnabled: document.getElementById('watermarkEnabled'),
  watermarkOptions: document.getElementById('watermarkOptions'),
  watermarkText: document.getElementById('watermarkText'),
  watermarkStyle: document.getElementById('watermarkStyle'),
  watermarkOpacity: document.getElementById('watermarkOpacity'),
  wmOpacityVal: document.getElementById('wmOpacityVal'),
  paperSize: document.getElementById('paperSize'),
  paperOrientation: document.getElementById('paperOrientation'),
  productsPerPage: document.getElementById('productsPerPage'),
  currencySymbol: document.getElementById('currencySymbol'),
  globalShowPrices: document.getElementById('globalShowPrices'),
  pdfQuality: document.getElementById('pdfQuality'),
  productListContainer: document.getElementById('productListContainer'),
  catalogueRoot: document.getElementById('catalogueRoot'),
  paperBadge: document.getElementById('paperBadge'),
  pageCountBadge: document.getElementById('pageCountBadge'),
  previewScaleWrapper: document.getElementById('previewScaleWrapper'),
  previewScroll: document.getElementById('previewScroll'),
  zoomLabel: document.getElementById('zoomLabel'),
  dynamicPageStyle: document.getElementById('dynamic-page-style'),
  // Product Modal
  productModal: document.getElementById('productModal'),
  productModalTitle: document.getElementById('productModalTitle'),
  prodName: document.getElementById('prodName'),
  prodCategory: document.getElementById('prodCategory'),
  prodMrp: document.getElementById('prodMrp'),
  prodPrice: document.getElementById('prodPrice'),
  prodUnit: document.getElementById('prodUnit'),
  prodDiscountPreview: document.getElementById('prodDiscountPreview'),
  prodImagesInput: document.getElementById('prodImagesInput'),
  prodImageDropzone: document.getElementById('prodImageDropzone'),
  prodImagesPreview: document.getElementById('prodImagesPreview'),
  prodImgCount: document.getElementById('prodImgCount'),
  prodDescription: document.getElementById('prodDescription'),
  prodTablesContainer: document.getElementById('prodTablesContainer'),
  // Bulk Discount Modal
  bulkDiscountModal: document.getElementById('bulkDiscountModal'),
  bulkDiscountPercent: document.getElementById('bulkDiscountPercent'),
  bulkDiscountBase: document.getElementById('bulkDiscountBase'),
  // Saved Modal
  savedModal: document.getElementById('savedModal'),
  savedCataloguesList: document.getElementById('savedCataloguesList'),
  exportOverlay: document.getElementById('exportOverlay'),
  exportStatusText: document.getElementById('exportStatusText')
};

// =========================================================
// Original Full-Size Image Reader (No Resize / No Cropping)
// =========================================================
function readOriginalImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// =========================================================
// Sync Form <-> State
// =========================================================
function populateFormFromState() {
  // Backfill any new v2 fields on older saved v1 catalogues
  state = { ...createBlankCatalogue(), ...state };

  els.companyName.value = state.companyName || '';
  els.catalogueTitle.value = state.catalogueTitle || '';
  els.catalogueSubtitle.value = state.catalogueSubtitle || '';
  els.offerValidTill.value = state.offerValidTill || '';
  els.includeCover.checked = state.includeCover !== false;
  els.includeToc.checked = Boolean(state.includeToc);
  const galOn = state.includePhotoGallery !== false;
  els.includePhotoGallery.checked = galOn;
  els.includePhotoGalleryDesign.checked = galOn;
  els.photoGalleryOptions.style.display = galOn ? 'block' : 'none';
  els.includeBackCover.checked = state.includeBackCover !== false;

  const prodH = Number(state.productPhotoHeight) || 75;
  els.productPhotoHeight.value = prodH;
  els.prodPhotoHeightVal.textContent = prodH + ' mm';

  els.galleryTitle.value = state.galleryTitle || 'All Product Photos Gallery';
  const galSize = Number(state.galleryPhotoSize) || 52;
  els.galleryPhotoSize.value = galSize;
  els.galleryPhotoSizeVal.textContent = galSize + ' mm';
  els.galleryColumns.value = String(state.galleryColumns || 3);
  els.galleryShowCaptions.checked = state.galleryShowCaptions !== false;
  els.contactName.value = state.contactName || '';
  els.contactPhone.value = state.contactPhone || '';
  els.contactEmail.value = state.contactEmail || '';
  els.contactWebsite.value = state.contactWebsite || '';
  els.contactAddress.value = state.contactAddress || '';
  els.upiId.value = state.upiId || '';
  els.gstin.value = state.gstin || '';
  els.showWhatsappQr.checked = state.showWhatsappQr !== false;
  els.showProductWaBtn.checked = state.showProductWaBtn !== false;
  els.gstNote.value = state.gstNote || '';
  els.termsText.value = state.termsText || '';

  els.watermarkEnabled.checked = Boolean(state.watermarkEnabled);
  els.watermarkOptions.style.display = state.watermarkEnabled ? 'block' : 'none';
  els.watermarkText.value = state.watermarkText || '';
  els.watermarkStyle.value = state.watermarkStyle || 'diagonal';
  els.watermarkOpacity.value = state.watermarkOpacity ?? 28;
  els.wmOpacityVal.textContent = (state.watermarkOpacity ?? 28) + '%';

  els.paperSize.value = state.paperSize || 'A4';
  els.paperOrientation.value = state.orientation || 'portrait';
  els.productsPerPage.value = String(state.productsPerPage || 1);
  els.currencySymbol.value = state.currency || '₹';
  els.globalShowPrices.value = state.globalShowPrices || 'show';
  els.pdfQuality.value = state.pdfQuality || 'hd';

  if (state.logo) {
    els.logoPreviewImg.src = state.logo;
    els.logoPreviewImg.style.display = 'block';
    els.logoPreviewBox.querySelector('.logo-placeholder').style.display = 'none';
    els.btnRemoveLogo.style.display = 'inline-flex';
  } else {
    els.logoPreviewImg.style.display = 'none';
    els.logoPreviewBox.querySelector('.logo-placeholder').style.display = 'block';
    els.btnRemoveLogo.style.display = 'none';
  }

  if (state.customAccent) els.customAccent.value = state.customAccent;

  renderThemeSelector();
  renderProductList();
  renderCataloguePreview();
}

function renderThemeSelector() {
  els.themeGrid.innerHTML = THEMES.map(t => `
    <div class="theme-option ${state.theme === t.id ? 'active' : ''}" data-theme="${t.id}">
      <div class="theme-swatches">${t.swatches.map(c => `<span class="swatch" style="background:${c}"></span>`).join('')}</div>
      <div class="theme-name">${t.name}</div>
      <div class="theme-desc">${t.desc}</div>
    </div>
  `).join('');

  els.themeGrid.querySelectorAll('.theme-option').forEach(card => {
    card.addEventListener('click', () => {
      state.theme = card.dataset.theme;
      state.customAccent = '';
      renderThemeSelector();
      renderCataloguePreview();
      markUnsaved();
    });
  });
}

function renderProductList() {
  els.productCountTab.textContent = state.products.length;
  if (!state.products.length) {
    els.productListContainer.innerHTML = `
      <div class="empty-state">
        No products added yet.<br/>Click <strong>+ Add New Product</strong> or <strong>Import CSV</strong> to get started.
      </div>`;
    return;
  }

  els.productListContainer.innerHTML = state.products.map((p, idx) => {
    const thumb = p.images && p.images.length
      ? `<img src="${p.images[0]}" alt="">`
      : `<span style="font-size:10px;color:#94a3b8;">No Img</span>`;
    const disc = computeDiscountPct(p.mrp, p.price);
    const priceLabel = p.price
      ? `${state.currency}${p.price}` + (p.mrp ? ` (MRP ${state.currency}${p.mrp})` : '')
      : (p.mrp ? `MRP ${state.currency}${p.mrp}` : 'Price Hidden');
    const imgCount = (p.images || []).length;
    const tblCount = (p.tables || []).length;
    return `
      <div class="product-item-card">
        <div class="product-thumb">${thumb}</div>
        <div class="product-meta">
          <h4>${escapeHtml(p.name)} ${disc > 0 ? `<span class="off-mini-tag">${disc}% OFF</span>` : ''}</h4>
          <p>${escapeHtml(priceLabel)} • ${imgCount} img${imgCount === 1 ? '' : 's'}${tblCount ? ` • ${tblCount} tbl` : ''}</p>
        </div>
        <div class="product-item-actions">
          <button class="btn btn-ghost btn-sm" onclick="moveProduct(${idx}, -1)" title="Move Up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn btn-ghost btn-sm" onclick="moveProduct(${idx}, 1)" title="Move Down" ${idx === state.products.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn btn-ghost btn-sm" onclick="duplicateProduct('${p.id}')" title="Duplicate Product">📋</button>
          <button class="btn btn-secondary btn-sm" onclick="openProductModal('${p.id}')">Edit</button>
          <button class="btn btn-danger-ghost btn-sm" onclick="deleteProduct('${p.id}')" title="Delete">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

// =========================================================
// Watermark, Gallery, Tables & Catalogue Renderer
// =========================================================
function getPaperDimensions() {
  const base = PAPER_SIZES[state.paperSize] || PAPER_SIZES.A4;
  return state.orientation === 'landscape'
    ? { w: base.h, h: base.w, name: base.name }
    : { w: base.w, h: base.h, name: base.name };
}

function updateDynamicPrintPageCSS() {
  const dim = getPaperDimensions();
  els.dynamicPageStyle.textContent = `@page { size: ${dim.w}mm ${dim.h}mm; margin: 0; }`;
  els.paperBadge.textContent = `${dim.name} ${state.orientation === 'landscape' ? 'Landscape' : 'Portrait'} (${dim.w} × ${dim.h} mm)`;
}

function buildWatermarkHtml() {
  if (!state.watermarkEnabled) return '';
  const text = (state.watermarkText || state.companyName || 'ORIGINAL PRODUCT').trim();
  if (!text) return '';
  const op = (Number(state.watermarkOpacity ?? 28) / 100).toFixed(2);
  const safe = escapeHtml(text);

  if (state.watermarkStyle === 'corner') {
    return `<div class="wm-overlay"><span class="wm-corner" style="opacity:${Math.min(1, Number(op) + 0.35)};">${safe}</span></div>`;
  }
  if (state.watermarkStyle === 'tiled') {
    const tiles = Array(9).fill(`<span>${safe}</span>`).join('');
    return `<div class="wm-overlay"><div class="wm-tiled" style="opacity:${op};">${tiles}</div></div>`;
  }
  return `<div class="wm-overlay"><span class="wm-diagonal" style="opacity:${op};">${safe}</span></div>`;
}

function buildImageBoxHtml(src, wm, extraClass = '', imgStyle = '') {
  return `<div class="cat-img-box ${extraClass}"><div class="cat-img-wrap"><img src="${src}" alt="" ${imgStyle ? `style="${imgStyle}"` : ''}>${wm}</div></div>`;
}

function buildProductGalleryHtml(images, perPage) {
  if (!images || !images.length) return '';
  const wm = buildWatermarkHtml();

  // Compact 4-per-page or 6-per-page grids show hero image cleanly at full uncropped proportions
  if (perPage >= 4) {
    return `<div class="cat-gallery count-1">${buildImageBoxHtml(images[0], wm, 'cat-img-main')}</div>`;
  }
  if (images.length === 1) {
    return `<div class="cat-gallery count-1">${buildImageBoxHtml(images[0], wm, 'cat-img-main')}</div>`;
  }
  if (images.length === 2) {
    return `<div class="cat-gallery count-2">${buildImageBoxHtml(images[0], wm)}${buildImageBoxHtml(images[1], wm)}</div>`;
  }
  const [hero, ...rest] = images;
  const colsClass = rest.length > 4 ? 'cols-3' : '';
  const extraRowsClass = rest.length > 4 ? 'extra-rows' : '';
  return `
    <div class="cat-gallery count-many ${extraRowsClass}">
      ${buildImageBoxHtml(hero, wm, 'cat-img-main')}
      <div class="cat-gallery-thumbs ${colsClass}">
        ${rest.map(src => buildImageBoxHtml(src, wm)).join('')}
      </div>
    </div>`;
}

function buildTablesHtml(tables, perPage) {
  if (!tables || !tables.length || perPage >= 4) return '';
  return tables.map(t => {
    const hasHeaders = t.headers && t.headers.some(h => h.trim() !== '');
    const validRows = (t.rows || []).filter(r => r.some(c => c.trim() !== ''));
    if (!hasHeaders && !validRows.length) return '';
    return `
      <div class="cat-spec-block">
        ${t.title ? `<div class="cat-spec-title">${escapeHtml(t.title)}</div>` : ''}
        <table class="cat-spec-table">
          ${hasHeaders ? `<thead><tr>${t.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>` : ''}
          <tbody>
            ${validRows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }).join('');
}

function buildPricePillHtml(p) {
  if (state.globalShowPrices !== 'show') return '';
  const hasPrice = p.price && p.price.trim() !== '';
  const hasMrp = p.mrp && p.mrp.trim() !== '';
  if (!hasPrice && !hasMrp) return '';

  const disc = computeDiscountPct(p.mrp, p.price);
  const displayPrice = hasPrice ? p.price : p.mrp;

  return `
    <div class="cat-price-pill">
      ${hasPrice && hasMrp ? `
        <div class="cat-price-mrp-row">
          <span class="cat-price-mrp">${escapeHtml(state.currency)}${escapeHtml(p.mrp)}</span>
          ${disc > 0 ? `<span class="cat-discount-badge">${disc}% OFF</span>` : ''}
        </div>` : ''}
      <div class="cat-price-value">${escapeHtml(state.currency)}${escapeHtml(displayPrice)}</div>
      ${p.unit ? `<span class="cat-price-unit">${escapeHtml(p.unit)}</span>` : ''}
    </div>`;
}

function renderCataloguePreview() {
  updateDynamicPrintPageCSS();
  const dim = getPaperDimensions();
  const root = els.catalogueRoot;

  root.className = `catalogue-root theme-${state.theme}`;
  if (state.customAccent) root.style.setProperty('--cat-accent', state.customAccent);
  else root.style.removeProperty('--cat-accent');
  root.style.setProperty('--prod-photo-h', (Number(state.productPhotoHeight) || 75) + 'mm');

  const pageStyle = `width:${dim.w}mm; height:${dim.h}mm;`;
  const perPage = Number(state.productsPerPage) || 1;
  const pages = [];

  const waUrl = buildWhatsappUrl(state.contactPhone, `Hello ${state.companyName || ''}, I viewed your ${state.catalogueTitle || 'product catalogue'} and would like to inquire.`);
  const waQrSrc = (state.showWhatsappQr && waUrl) ? generateQrDataUrl(waUrl) : '';
  const upiUrl = state.upiId ? `upi://pay?pa=${encodeURIComponent(state.upiId.trim())}&pn=${encodeURIComponent(state.companyName || 'Merchant')}&cu=INR` : '';
  const upiQrSrc = upiUrl ? generateQrDataUrl(upiUrl) : '';

  // Footer helper
  const footerContacts = [];
  if (state.contactName) footerContacts.push(`<span><strong>${escapeHtml(state.contactName)}</strong></span>`);
  if (state.contactPhone) footerContacts.push(`<span>📞 ${escapeHtml(state.contactPhone)}</span>`);
  if (state.contactEmail) footerContacts.push(`<span>✉️ ${escapeHtml(state.contactEmail)}</span>`);
  if (state.contactWebsite) footerContacts.push(`<span>🌐 ${escapeHtml(state.contactWebsite)}</span>`);

  const buildStandardHeader = () => `
    <header class="cat-page-header">
      <div class="cat-header-left">
        ${state.logo ? `<img class="cat-header-logo" src="${state.logo}" alt="Logo">` : ''}
        <span class="cat-header-company">${escapeHtml(state.companyName || 'Company Catalogue')}</span>
      </div>
      <div class="cat-header-right">
        <span class="cat-header-title">${escapeHtml(state.catalogueTitle || '')}</span>
        ${state.offerValidTill ? `<span class="cat-header-offer">${escapeHtml(state.offerValidTill)}</span>` : ''}
      </div>
    </header>`;

  const buildStandardFooter = (pageNum) => `
    <footer class="cat-page-footer">
      <div class="cat-footer-contact">
        ${footerContacts.join('') || escapeHtml(state.companyName || '')}
        ${state.gstNote ? `<span class="cat-footer-gst">• ${escapeHtml(state.gstNote)}</span>` : ''}
      </div>
      <div class="cat-footer-right">
        <span class="cat-app-credit">Catalogue Studio</span>
        <span>•</span>
        <span>Page ${pageNum}</span>
      </div>
    </footer>`;

  // 1. Cover Page
  if (state.includeCover) {
    const mosaicImgs = [];
    for (const p of state.products) {
      if (p.images && p.images[0] && mosaicImgs.length < 4) mosaicImgs.push(p.images[0]);
    }
    const contactItems = [];
    if (state.contactName) contactItems.push(`<div><strong>Contact:</strong> ${escapeHtml(state.contactName)}</div>`);
    if (state.contactPhone) contactItems.push(`<div><strong>WhatsApp / Call:</strong> ${escapeHtml(state.contactPhone)}</div>`);
    if (state.contactEmail) contactItems.push(`<div><strong>Email:</strong> ${escapeHtml(state.contactEmail)}</div>`);
    if (state.contactWebsite) contactItems.push(`<div><strong>Web:</strong> ${escapeHtml(state.contactWebsite)}</div>`);
    if (state.gstin) contactItems.push(`<div><strong>GSTIN:</strong> ${escapeHtml(state.gstin)}</div>`);
    if (state.contactAddress) contactItems.push(`<div style="grid-column:1/-1;"><strong>Address:</strong> ${escapeHtml(state.contactAddress)}</div>`);

    pages.push(`
      <article class="cat-page size-${state.paperSize}" style="${pageStyle}">
        <div class="cat-cover">
          <div class="cat-cover-accent-bar"></div>
          <div class="cat-cover-top">
            ${state.logo ? `<img class="cat-cover-logo" src="${state.logo}" alt="Logo">` : '<div></div>'}
            <div class="cat-cover-company">${escapeHtml(state.companyName || 'Your Company Name')}</div>
          </div>

          <div class="cat-cover-center">
            ${state.offerValidTill ? `<div class="cat-offer-ribbon">${escapeHtml(state.offerValidTill)}</div>` : ''}
            <h1 class="cat-cover-title">${escapeHtml(state.catalogueTitle || 'Product Catalogue')}</h1>
            ${state.catalogueSubtitle ? `<p class="cat-cover-subtitle">${escapeHtml(state.catalogueSubtitle)}</p>` : ''}
            ${mosaicImgs.length ? `<div class="cat-cover-mosaic">${mosaicImgs.map(src => `<img src="${src}" alt="">`).join('')}</div>` : ''}
          </div>

          <div>
            <div class="cat-cover-bottom-row">
              ${contactItems.length ? `<div class="cat-cover-footer">${contactItems.join('')}</div>` : '<div style="flex:1;"></div>'}
              ${waQrSrc ? `
                <div class="cat-qr-card">
                  <img src="${waQrSrc}" alt="WhatsApp QR">
                  <span class="cat-qr-label">Scan for WhatsApp</span>
                </div>` : ''}
            </div>
            <div class="cat-cover-app-credit">Catalogue Studio</div>
          </div>
        </div>
      </article>
    `);
  }

  // 2. Auto Table of Contents / Index Page
  if (state.includeToc && state.products.length > 0) {
    const firstProductPageNum = pages.length + 2; // Cover(opt) + this TOC page + 1
    const grouped = new Map();
    state.products.forEach((p, idx) => {
      const cat = (p.category || 'All Products').trim();
      if (!grouped.has(cat)) grouped.set(cat, []);
      const pg = firstProductPageNum + Math.floor(idx / perPage);
      grouped.get(cat).push({ p, pg });
    });

    const tocGroupsHtml = Array.from(grouped.entries()).map(([cat, items]) => `
      <div class="cat-toc-group">
        <div class="cat-toc-cat">${escapeHtml(cat)}</div>
        ${items.map(({ p, pg }) => {
          const priceStr = (state.globalShowPrices === 'show' && (p.price || p.mrp))
            ? `${state.currency}${p.price || p.mrp}` : '';
          return `
            <div class="cat-toc-row">
              <span class="cat-toc-name">${escapeHtml(p.name)}</span>
              ${priceStr ? `<span class="cat-toc-price">${escapeHtml(priceStr)}</span>` : ''}
              <span class="cat-toc-pg">P. ${pg}</span>
            </div>`;
        }).join('')}
      </div>
    `).join('');

    const totalProductPages = Math.ceil(state.products.length / perPage);
    const allPhotosCount = state.products.reduce((acc, p) => acc + ((p.images || []).length), 0);
    const galleryTocRow = (state.includePhotoGallery !== false && allPhotosCount > 0) ? `
      <div class="cat-toc-group" style="margin-top:4mm;">
        <div class="cat-toc-cat">Photo Showcase</div>
        <div class="cat-toc-row">
          <span class="cat-toc-name">${escapeHtml(state.galleryTitle || 'All Product Photos Gallery')} (${allPhotosCount} Photos)</span>
          <span class="cat-toc-pg">P. ${firstProductPageNum + totalProductPages}</span>
        </div>
      </div>` : '';

    const tocPageNum = pages.length + 1;
    pages.push(`
      <article class="cat-page size-${state.paperSize}" style="${pageStyle}">
        ${buildStandardHeader()}
        <div class="cat-page-body">
          <h2 class="cat-toc-title">Catalogue Index</h2>
          ${tocGroupsHtml}
          ${galleryTocRow}
        </div>
        ${buildStandardFooter(tocPageNum)}
      </article>
    `);
  }

  // 3. Product Pages
  for (let i = 0; i < state.products.length; i += perPage) {
    const chunk = state.products.slice(i, i + perPage);
    const pageNum = pages.length + 1;

    const productsHtml = chunk.map(p => {
      const prodWaUrl = (state.showProductWaBtn && state.contactPhone)
        ? buildWhatsappUrl(state.contactPhone, `Hello, I am interested in "${p.name}"${p.category ? ' (' + p.category + ')' : ''}. Please share details/best quote.`)
        : '';

      return `
        <div class="cat-product">
          <div class="cat-product-head">
            <div>
              ${p.category ? `<span class="cat-product-cat">${escapeHtml(p.category)}</span>` : ''}
              <h2 class="cat-product-name">${escapeHtml(p.name)}</h2>
            </div>
            ${buildPricePillHtml(p)}
          </div>

          ${buildProductGalleryHtml(p.images, perPage)}
          ${p.description && stripHtml(p.description).trim() ? `<div class="cat-description">${p.description}</div>` : ''}
          ${buildTablesHtml(p.tables, perPage)}
          ${prodWaUrl ? `<a class="cat-wa-link" href="${prodWaUrl}" target="_blank" rel="noopener">💬 Inquire on WhatsApp</a>` : ''}
        </div>
      `;
    }).join('');

    const bodyGridClass = perPage === 4 ? 'grid-4' : (perPage === 6 ? 'grid-6' : '');

    pages.push(`
      <article class="cat-page size-${state.paperSize} per-page-${perPage}" style="${pageStyle}">
        ${buildStandardHeader()}
        <div class="cat-page-body ${bodyGridClass}">
          ${productsHtml}
        </div>
        ${buildStandardFooter(pageNum)}
      </article>
    `);
  }

  // 3.5. All Uploaded Photos Gallery (Second-to-Last Part — Right Before Back Cover)
  if (state.includePhotoGallery !== false) {
    const allPhotos = [];
    state.products.forEach(p => {
      (p.images || []).forEach((src, imgIdx) => {
        allPhotos.push({
          src,
          productName: p.name || 'Product',
          photoNum: imgIdx + 1,
          totalForProduct: (p.images || []).length
        });
      });
    });

    if (allPhotos.length > 0) {
      const cols = Math.max(1, Number(state.galleryColumns) || 3);
      const photoSizeMm = Math.max(25, Math.min(120, Number(state.galleryPhotoSize) || 52));
      const showCaps = state.galleryShowCaptions !== false;
      const wm = buildWatermarkHtml();

      // Calculate exact rows that fit inside the current Indian paper size without clipping
      const availHeightMm = Math.max(photoSizeMm + 15, dim.h - 54);
      const rowHeightMm = photoSizeMm + (showCaps ? 7.5 : 1.5) + 4;
      const rowsPerPage = Math.max(1, Math.floor(availHeightMm / rowHeightMm));
      const itemsPerPage = rowsPerPage * cols;
      const heading = state.galleryTitle || 'All Product Photos Gallery';

      for (let start = 0; start < allPhotos.length; start += itemsPerPage) {
        const slice = allPhotos.slice(start, start + itemsPerPage);
        const pageNum = pages.length + 1;
        const isCont = start > 0;

        const tilesHtml = slice.map(item => `
          <div class="cat-allphoto-item">
            <div class="cat-img-wrap">
              <img src="${item.src}" alt="${escapeAttr(item.productName)}" style="max-height:${photoSizeMm}mm;">
              ${wm}
            </div>
            ${showCaps ? `<div class="cat-allphoto-caption">${escapeHtml(item.productName)}${item.totalForProduct > 1 ? ` (${item.photoNum})` : ''}</div>` : ''}
          </div>
        `).join('');

        pages.push(`
          <article class="cat-page size-${state.paperSize}" style="${pageStyle}">
            ${buildStandardHeader()}
            <div class="cat-page-body">
              <div class="cat-allphotos-header">
                <h2 class="cat-allphotos-title">${escapeHtml(heading)}${isCont ? ' (Cont.)' : ''}</h2>
                <span class="cat-allphotos-sub">${allPhotos.length} Total Photo${allPhotos.length === 1 ? '' : 's'}</span>
              </div>
              <div class="cat-allphotos-grid" style="grid-template-columns:repeat(${cols}, 1fr);">
                ${tilesHtml}
              </div>
            </div>
            ${buildStandardFooter(pageNum)}
          </article>
        `);
      }
    }
  }

  // 4. Back Cover Page
  if (state.includeBackCover) {
    const backPageNum = pages.length + 1;
    pages.push(`
      <article class="cat-page size-${state.paperSize}" style="${pageStyle}">
        <div class="cat-back-cover">
          <div class="cat-cover-accent-bar"></div>
          <div style="margin-top:12mm;">
            ${state.logo ? `<img class="cat-cover-logo" src="${state.logo}" alt="Logo" style="margin-bottom:4mm;">` : ''}
            <h2 style="font-family:var(--cat-heading-font);font-size:24pt;font-weight:800;color:var(--cat-accent);">${escapeHtml(state.companyName || 'Thank You')}</h2>
            <p style="font-size:11pt;color:var(--cat-muted);margin-top:3mm;">For Wholesale Inquiries, Bulk Orders & Custom Requirements</p>
          </div>

          <div class="cat-back-qr-row">
            ${waQrSrc ? `
              <div class="cat-qr-card">
                <img src="${waQrSrc}" alt="WhatsApp QR">
                <span class="cat-qr-label">WhatsApp Order</span>
              </div>` : ''}
            ${upiQrSrc ? `
              <div class="cat-qr-card">
                <img src="${upiQrSrc}" alt="UPI Payment QR">
                <span class="cat-qr-label">Scan & Pay (UPI)</span>
              </div>` : ''}
          </div>

          <div style="font-size:10.5pt;line-height:1.7;">
            ${state.contactName ? `<div><strong>${escapeHtml(state.contactName)}</strong></div>` : ''}
            ${state.contactPhone ? `<div>📞 ${escapeHtml(state.contactPhone)}</div>` : ''}
            ${state.contactEmail ? `<div>✉️ ${escapeHtml(state.contactEmail)}</div>` : ''}
            ${state.contactWebsite ? `<div>🌐 ${escapeHtml(state.contactWebsite)}</div>` : ''}
            ${state.gstin ? `<div><strong>GSTIN:</strong> ${escapeHtml(state.gstin)}</div>` : ''}
            ${state.contactAddress ? `<div style="margin-top:2mm;color:var(--cat-muted);">${escapeHtml(state.contactAddress)}</div>` : ''}
          </div>

          <div>
            ${(state.termsText || state.gstNote) ? `
              <div class="cat-back-terms">
                <h4>Terms & Important Notes</h4>
                ${state.gstNote ? `<p><strong>• ${escapeHtml(state.gstNote)}</strong></p>` : ''}
                ${state.termsText ? `<p style="white-space:pre-line;margin-top:1.5mm;">${escapeHtml(state.termsText)}</p>` : ''}
              </div>` : ''}
            <p style="font-size:7.5pt;color:var(--cat-muted);margin-top:5mm;"><span class="cat-app-credit">Catalogue Studio</span> &nbsp;•&nbsp; Page ${backPageNum}</p>
          </div>
        </div>
      </article>
    `);
  }

  if (!pages.length) {
    pages.push(`
      <article class="cat-page size-${state.paperSize}" style="${pageStyle}">
        <div style="margin:auto;text-align:center;padding:20mm;color:var(--cat-muted);">
          <h2>Your Catalogue is Empty</h2>
          <p style="margin-top:8px;">Add your company details or products from the left editor panel.</p>
        </div>
      </article>
    `);
  }

  root.innerHTML = pages.join('');
  els.pageCountBadge.textContent = `${pages.length} Page${pages.length === 1 ? '' : 's'}`;
  applyZoom();
}

// =========================================================
// Product Modal (Multi-Image + MRP/Offer + Spec Tables)
// =========================================================
function updateModalDiscountPreview() {
  const disc = computeDiscountPct(els.prodMrp.value, els.prodPrice.value);
  if (disc > 0) {
    const saveAmt = (parseNumericPrice(els.prodMrp.value) - parseNumericPrice(els.prodPrice.value)).toFixed(0);
    els.prodDiscountPreview.textContent = `🏷️ Offer Badge Preview: ${disc}% OFF (Customer saves ${state.currency}${saveAmt})`;
    els.prodDiscountPreview.style.display = 'block';
  } else {
    els.prodDiscountPreview.style.display = 'none';
  }
}

window.openProductModal = function(prodId = null) {
  editingProductId = prodId;
  if (prodId) {
    const prod = state.products.find(p => p.id === prodId);
    if (!prod) return;
    els.productModalTitle.textContent = 'Edit Product';
    els.prodName.value = prod.name || '';
    els.prodCategory.value = prod.category || '';
    els.prodMrp.value = prod.mrp || '';
    els.prodPrice.value = prod.price || '';
    els.prodUnit.value = prod.unit || '';
    els.prodDescription.innerHTML = prod.description || '';
    modalImages = [...(prod.images || [])];
    modalTables = JSON.parse(JSON.stringify(prod.tables || []));
  } else {
    els.productModalTitle.textContent = 'Add New Product';
    els.prodName.value = '';
    els.prodCategory.value = '';
    els.prodMrp.value = '';
    els.prodPrice.value = '';
    els.prodUnit.value = '';
    els.prodDescription.innerHTML = '';
    modalImages = [];
    modalTables = [];
  }
  updateModalDiscountPreview();
  renderModalImages();
  renderModalTables();
  els.productModal.style.display = 'flex';
  els.prodName.focus();
};

function closeProductModal() {
  els.productModal.style.display = 'none';
  editingProductId = null;
}

function renderModalImages() {
  els.prodImgCount.textContent = `${modalImages.length} image${modalImages.length === 1 ? '' : 's'} uploaded`;
  els.prodImagesPreview.innerHTML = modalImages.map((src, i) => `
    <div class="img-tile ${i === 0 ? 'primary' : ''}">
      ${i === 0 ? '<span class="primary-pill">MAIN</span>' : ''}
      <img src="${src}" alt="">
      <div class="img-tile-bar">
        <button type="button" class="img-tile-btn ${i === 0 ? 'star-active' : ''}" onclick="setPrimaryModalImg(${i})" title="Set as Main Image">★</button>
        <button type="button" class="img-tile-btn" onclick="removeModalImg(${i})" title="Remove">✕</button>
      </div>
    </div>
  `).join('');
}

window.setPrimaryModalImg = function(idx) {
  if (idx === 0) return;
  const [img] = modalImages.splice(idx, 1);
  modalImages.unshift(img);
  renderModalImages();
};

window.removeModalImg = function(idx) {
  modalImages.splice(idx, 1);
  renderModalImages();
};

async function handleProductImageFiles(files) {
  const arr = Array.from(files).filter(f => f.type.startsWith('image/'));
  for (const file of arr) {
    const dataUrl = await readOriginalImage(file);
    modalImages.push(dataUrl);
  }
  renderModalImages();
}

function renderModalTables() {
  if (!modalTables.length) {
    els.prodTablesContainer.innerHTML = `<p class="hint">No tables added. Click <strong>+ Add Spec Table</strong> for specs, size charts, or bulk slabs.</p>`;
    return;
  }

  els.prodTablesContainer.innerHTML = modalTables.map((tbl, tIdx) => `
    <div class="table-editor-card">
      <div class="table-editor-head">
        <input type="text" value="${escapeAttr(tbl.title)}" placeholder="Table Heading" oninput="updateTableTitle(${tIdx}, this.value)" />
        <button type="button" class="btn btn-secondary btn-sm" onclick="addTableRow(${tIdx})">+ Row</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="addTableCol(${tIdx})">+ Col</button>
        <button type="button" class="btn btn-danger-ghost btn-sm" onclick="removeTable(${tIdx})">Delete</button>
      </div>
      <div class="table-scroll">
        <table class="editable-spec-table">
          <thead>
            <tr>
              ${tbl.headers.map((h, cIdx) => `
                <th>
                  <div style="display:flex;align-items:center;gap:2px;">
                    <input type="text" value="${escapeAttr(h)}" placeholder="Header ${cIdx + 1}" oninput="updateTableHeader(${tIdx}, ${cIdx}, this.value)" />
                    ${tbl.headers.length > 1 ? `<button type="button" class="btn btn-danger-ghost btn-sm" style="padding:2px 4px;" onclick="removeTableCol(${tIdx}, ${cIdx})">×</button>` : ''}
                  </div>
                </th>
              `).join('')}
              <th style="width:32px;"></th>
            </tr>
          </thead>
          <tbody>
            ${tbl.rows.map((row, rIdx) => `
              <tr>
                ${row.map((cell, cIdx) => `
                  <td><input type="text" value="${escapeAttr(cell)}" placeholder="Value" oninput="updateTableCell(${tIdx}, ${rIdx}, ${cIdx}, this.value)" /></td>
                `).join('')}
                <td style="text-align:center;">
                  <button type="button" class="btn btn-danger-ghost btn-sm" style="padding:2px 5px;" onclick="removeTableRow(${tIdx}, ${rIdx})">×</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `).join('');
}

window.updateTableTitle = (tIdx, val) => { modalTables[tIdx].title = val; };
window.updateTableHeader = (tIdx, cIdx, val) => { modalTables[tIdx].headers[cIdx] = val; };
window.updateTableCell = (tIdx, rIdx, cIdx, val) => { modalTables[tIdx].rows[rIdx][cIdx] = val; };
window.addTableRow = (tIdx) => { modalTables[tIdx].rows.push(Array(modalTables[tIdx].headers.length).fill('')); renderModalTables(); };
window.removeTableRow = (tIdx, rIdx) => { modalTables[tIdx].rows.splice(rIdx, 1); renderModalTables(); };
window.addTableCol = (tIdx) => { modalTables[tIdx].headers.push('Column ' + (modalTables[tIdx].headers.length + 1)); modalTables[tIdx].rows.forEach(r => r.push('')); renderModalTables(); };
window.removeTableCol = (tIdx, cIdx) => { if (modalTables[tIdx].headers.length <= 1) return; modalTables[tIdx].headers.splice(cIdx, 1); modalTables[tIdx].rows.forEach(r => r.splice(cIdx, 1)); renderModalTables(); };
window.removeTable = (tIdx) => { modalTables.splice(tIdx, 1); renderModalTables(); };

function saveProductFromModal() {
  const name = els.prodName.value.trim();
  if (!name) { alert('Please enter a Product Name.'); els.prodName.focus(); return; }
  const prodData = {
    id: editingProductId || ('prod_' + Date.now()),
    name,
    category: els.prodCategory.value.trim(),
    mrp: els.prodMrp.value.trim(),
    price: els.prodPrice.value.trim(),
    unit: els.prodUnit.value.trim(),
    images: [...modalImages],
    description: els.prodDescription.innerHTML,
    tables: JSON.parse(JSON.stringify(modalTables))
  };

  if (editingProductId) {
    const idx = state.products.findIndex(p => p.id === editingProductId);
    if (idx !== -1) state.products[idx] = prodData;
  } else {
    state.products.push(prodData);
  }

  closeProductModal();
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
}

window.moveProduct = function(idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= state.products.length) return;
  [state.products[idx], state.products[target]] = [state.products[target], state.products[idx]];
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
};

window.duplicateProduct = function(id) {
  const idx = state.products.findIndex(p => p.id === id);
  if (idx === -1) return;
  const clone = JSON.parse(JSON.stringify(state.products[idx]));
  clone.id = 'prod_' + Date.now();
  clone.name = clone.name + ' (Copy)';
  state.products.splice(idx + 1, 0, clone);
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
};

window.deleteProduct = function(id) {
  if (!confirm('Delete this product from the catalogue?')) return;
  state.products = state.products.filter(p => p.id !== id);
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
};

// =========================================================
// CSV Bulk Product Import (RFC-4180 Compliant Parser)
// =========================================================
function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { cell += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\r' && next === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else { cell += ch; }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

function downloadSampleCsv() {
  const sample = [
    ['Product Name', 'Category', 'MRP', 'Offer Price', 'Unit', 'Description', 'Specs (Key:Value | Key:Value)'],
    ['20L Aqua Fresh Camper', 'Insulated Campers', '650', '485', 'per pc (MOQ 24)', 'Heavy-duty PUF insulated 20L water camper with leak-proof tap.', 'Capacity:20 Litres | Material:Food-Grade Virgin PP | Colors:Blue, Red, Green'],
    ['17L Blackberry Jug', 'Insulated Campers', '560', '420', 'per pc (MOQ 24)', 'Compact insulated water jug available with or without base ring.', 'Capacity:17 Litres | Packing:6 Pcs/Carton'],
    ['BT Replacement Ring', 'Spare Parts', '90', '65', 'per pc', 'High-strength molded base ring compatible with 17L & 20L jugs.', 'Material:Heavy PP | Fit:Universal 17L/20L']
  ].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');

  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'catalogue-products-template.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function importProductsFromCsv(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const rows = parseCsvText(e.target.result);
    if (rows.length < 2) {
      alert('CSV file must have a header row and at least one product row.');
      return;
    }
    const headers = rows[0].map(h => h.trim().toLowerCase());
    const findIdx = (keys) => headers.findIndex(h => keys.some(k => h.includes(k)));

    const iName = findIdx(['product', 'name', 'title']);
    const iCat = findIdx(['category', 'sku', 'code']);
    const iMrp = findIdx(['mrp', 'list']);
    const iPrice = findIdx(['offer', 'price', 'rate', 'selling']);
    const iUnit = findIdx(['unit', 'moq', 'pack']);
    const iDesc = findIdx(['desc', 'detail', 'highlight']);
    const iSpecs = findIdx(['spec', 'table', 'attr']);

    if (iName === -1) {
      alert('Could not find a "Product Name" column in the CSV header. Download the Sample CSV to see the format.');
      return;
    }

    let imported = 0;
    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      const name = (cols[iName] || '').trim();
      if (!name) continue;

      const tables = [];
      if (iSpecs !== -1 && cols[iSpecs] && cols[iSpecs].trim()) {
        const specRows = cols[iSpecs].split('|').map(pair => {
          const [k, ...v] = pair.split(':');
          return [(k || '').trim(), v.join(':').trim()];
        }).filter(pair => pair[0] || pair[1]);
        if (specRows.length) {
          tables.push({ title: 'Specifications', headers: ['Attribute', 'Details'], rows: specRows });
        }
      }

      const rawDesc = iDesc !== -1 ? (cols[iDesc] || '').trim() : '';
      state.products.push({
        id: 'prod_' + Date.now() + '_' + r,
        name,
        category: iCat !== -1 ? (cols[iCat] || '').trim() : '',
        mrp: iMrp !== -1 ? (cols[iMrp] || '').trim() : '',
        price: iPrice !== -1 ? (cols[iPrice] || '').trim() : '',
        unit: iUnit !== -1 ? (cols[iUnit] || '').trim() : '',
        images: [],
        description: rawDesc ? `<p>${escapeHtml(rawDesc)}</p>` : '',
        tables
      });
      imported++;
    }

    renderProductList();
    renderCataloguePreview();
    markUnsaved();
    alert(`Imported ${imported} product${imported === 1 ? '' : 's'} from CSV! Click Edit on any product to attach photos.`);
  };
  reader.readAsText(file);
}

// =========================================================
// Bulk Offer Discount Logic
// =========================================================
function applyBulkDiscount() {
  const pct = Number(els.bulkDiscountPercent.value);
  if (isNaN(pct) || pct < 0 || pct > 95) { alert('Enter a discount between 0 and 95%.'); return; }
  const mode = els.bulkDiscountBase.value;

  state.products.forEach(p => {
    const mrpNum = parseNumericPrice(p.mrp);
    const priceNum = parseNumericPrice(p.price);

    if (mode === 'mrp') {
      const base = mrpNum || priceNum;
      if (!base) return;
      p.mrp = String(Math.round(base));
      p.price = String(Math.round(base * (1 - pct / 100)));
    } else {
      const base = priceNum || mrpNum;
      if (!base) return;
      p.mrp = String(Math.round(base));
      p.price = String(Math.round(base * (1 - pct / 100)));
    }
  });

  els.bulkDiscountModal.style.display = 'none';
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
}

function clearBulkDiscounts() {
  state.products.forEach(p => {
    if (p.mrp) {
      p.price = p.mrp;
      p.mrp = '';
    }
  });
  els.bulkDiscountModal.style.display = 'none';
  renderProductList();
  renderCataloguePreview();
  markUnsaved();
}

// =========================================================
// Save / Load / Clone Catalogues (IndexedDB)
// =========================================================
function markUnsaved() { els.saveStatus.textContent = 'Unsaved changes'; }

async function saveCurrentCatalogue(silent = false) {
  state.updatedAt = Date.now();
  await dbPut(state);
  els.saveStatus.textContent = 'Saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await refreshSavedCount();
  if (!silent) {
    const btn = document.getElementById('btnSaveCatalogue');
    const orig = btn.innerHTML;
    btn.innerHTML = '✅ <span class="btn-text">Saved!</span>';
    setTimeout(() => { btn.innerHTML = orig; }, 1200);
  }
}

async function refreshSavedCount() {
  const all = await dbGetAll();
  els.savedCount.textContent = all.length;
  return all;
}

async function openSavedModal() {
  const all = (await dbGetAll()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!all.length) {
    els.savedCataloguesList.innerHTML = `<div class="empty-state">No saved catalogues yet. Click <strong>Save</strong> to store your work offline.</div>`;
  } else {
    els.savedCataloguesList.innerHTML = all.map(c => `
      <div class="saved-card ${c.id === state.id ? 'current' : ''}">
        <div>
          <h4>${escapeHtml(c.companyName || 'Untitled Company')} — ${escapeHtml(c.catalogueTitle || 'Catalogue')}</h4>
          <p>${(c.products || []).length} products • ${c.paperSize || 'A4'} • Updated ${new Date(c.updatedAt || Date.now()).toLocaleString()}</p>
        </div>
        <div class="btn-row">
          <button class="btn btn-secondary btn-sm" onclick="loadCatalogueById('${c.id}')">Open</button>
          <button class="btn btn-danger-ghost btn-sm" onclick="deleteCatalogueById('${c.id}')">Delete</button>
        </div>
      </div>
    `).join('');
  }
  els.savedModal.style.display = 'flex';
}

window.loadCatalogueById = async function(id) {
  const all = await dbGetAll();
  const found = all.find(c => c.id === id);
  if (!found) return;
  state = found;
  populateFormFromState();
  els.saveStatus.textContent = 'Loaded';
  els.savedModal.style.display = 'none';
};

window.deleteCatalogueById = async function(id) {
  if (!confirm('Permanently delete this saved catalogue?')) return;
  await dbDelete(id);
  await refreshSavedCount();
  await openSavedModal();
};

// =========================================================
// PDF Export (Print HD vs WhatsApp Light Mode)
// =========================================================
async function exportDirectPdf() {
  await saveCurrentCatalogue(true);

  if (typeof window.html2pdf === 'undefined') {
    alert('PDF export library is offline or still loading. Opening Print / Save as PDF instead.');
    window.print();
    return;
  }

  const dim = getPaperDimensions();
  const isLight = state.pdfQuality === 'light';
  els.exportStatusText.textContent = `Generating ${dim.name} PDF (${isLight ? 'WhatsApp Light' : 'Print HD'})...`;
  els.exportOverlay.style.display = 'flex';

  const prevTransform = els.previewScaleWrapper.style.transform;
  const prevGap = els.catalogueRoot.style.gap;
  els.previewScaleWrapper.style.transform = 'none';
  els.catalogueRoot.style.gap = '0px';

  const safeName = (state.companyName || state.catalogueTitle || 'product-catalogue')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const filename = `${safeName}-${state.paperSize}-${state.orientation}.pdf`;

  const opt = {
    margin: 0,
    filename,
    image: { type: 'jpeg', quality: isLight ? 0.72 : 0.95 },
    html2canvas: { scale: isLight ? 1.35 : 2, useCORS: true, logging: false },
    jsPDF: { unit: 'mm', format: [dim.w, dim.h], orientation: state.orientation, compress: true },
    pagebreak: { mode: ['css', 'legacy'] }
  };

  try {
    await window.html2pdf().set(opt).from(els.catalogueRoot).save();
  } catch (err) {
    console.error(err);
    alert('Direct PDF download failed. Opening browser Print / Save as PDF instead.');
    window.print();
  } finally {
    els.previewScaleWrapper.style.transform = prevTransform;
    els.catalogueRoot.style.gap = prevGap;
    els.exportOverlay.style.display = 'none';
  }
}

// =========================================================
// Zoom Controls & Utilities
// =========================================================
function applyZoom() {
  els.previewScaleWrapper.style.transform = `scale(${currentZoom})`;
  els.zoomLabel.textContent = Math.round(currentZoom * 100) + '%';
}

function fitPreviewZoom() {
  const dim = getPaperDimensions();
  const pagePx = (dim.w / 25.4) * 96;
  const avail = els.previewScroll.clientWidth - 64;
  currentZoom = Math.max(0.3, Math.min(1.0, avail / pagePx));
  applyZoom();
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escapeAttr(str) { return escapeHtml(str).replace(/'/g, '&#39;'); }
function stripHtml(html) { const tmp = document.createElement('div'); tmp.innerHTML = html || ''; return tmp.textContent || tmp.innerText || ''; }

// =========================================================
// PWA Registration & Install Prompt
// =========================================================
function setupPWA() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('SW registration skipped:', err);
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.btnInstallApp.style.display = 'inline-flex';
  });

  els.btnInstallApp.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      els.btnInstallApp.style.display = 'none';
    }
    deferredInstallPrompt = null;
  });

  window.addEventListener('appinstalled', () => {
    els.btnInstallApp.style.display = 'none';
    deferredInstallPrompt = null;
  });
}

// =========================================================
// Event Bindings & Init
// =========================================================
function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Mobile View Switcher
  document.querySelectorAll('.mobile-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mobile-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.body.classList.toggle('mobile-show-preview', btn.dataset.view === 'preview');
      if (btn.dataset.view === 'preview') setTimeout(fitPreviewZoom, 50);
    });
  });

  // Live Text Bindings
  const textBindings = [
    'companyName', 'catalogueTitle', 'catalogueSubtitle', 'offerValidTill',
    'contactName', 'contactPhone', 'contactEmail', 'contactWebsite', 'contactAddress',
    'upiId', 'gstin', 'termsText', 'watermarkText', 'galleryTitle'
  ];
  textBindings.forEach((key) => {
    els[key].addEventListener('input', (e) => {
      state[key] = e.target.value;
      renderCataloguePreview();
      markUnsaved();
    });
  });

  // Checkbox Bindings
  ['includeCover', 'includeToc', 'includeBackCover', 'showWhatsappQr', 'showProductWaBtn'].forEach(key => {
    els[key].addEventListener('change', (e) => {
      state[key] = e.target.checked;
      renderCataloguePreview();
      markUnsaved();
    });
  });

  // Photo Display & All Photos Gallery Controls
  function setGalleryEnabled(enabled) {
    state.includePhotoGallery = enabled;
    els.includePhotoGallery.checked = enabled;
    els.includePhotoGalleryDesign.checked = enabled;
    els.photoGalleryOptions.style.display = enabled ? 'block' : 'none';
    renderCataloguePreview();
    markUnsaved();
  }
  els.includePhotoGallery.addEventListener('change', (e) => setGalleryEnabled(e.target.checked));
  els.includePhotoGalleryDesign.addEventListener('change', (e) => setGalleryEnabled(e.target.checked));

  els.productPhotoHeight.addEventListener('input', (e) => {
    state.productPhotoHeight = Number(e.target.value);
    els.prodPhotoHeightVal.textContent = state.productPhotoHeight + ' mm';
    renderCataloguePreview();
    markUnsaved();
  });

  els.galleryPhotoSize.addEventListener('input', (e) => {
    state.galleryPhotoSize = Number(e.target.value);
    els.galleryPhotoSizeVal.textContent = state.galleryPhotoSize + ' mm';
    renderCataloguePreview();
    markUnsaved();
  });

  els.galleryColumns.addEventListener('change', (e) => {
    state.galleryColumns = Number(e.target.value);
    renderCataloguePreview();
    markUnsaved();
  });

  els.galleryShowCaptions.addEventListener('change', (e) => {
    state.galleryShowCaptions = e.target.checked;
    renderCataloguePreview();
    markUnsaved();
  });

  // Watermark Controls
  els.watermarkEnabled.addEventListener('change', (e) => {
    state.watermarkEnabled = e.target.checked;
    els.watermarkOptions.style.display = state.watermarkEnabled ? 'block' : 'none';
    renderCataloguePreview();
    markUnsaved();
  });
  els.watermarkStyle.addEventListener('change', (e) => {
    state.watermarkStyle = e.target.value;
    renderCataloguePreview();
    markUnsaved();
  });
  els.watermarkOpacity.addEventListener('input', (e) => {
    state.watermarkOpacity = Number(e.target.value);
    els.wmOpacityVal.textContent = state.watermarkOpacity + '%';
    renderCataloguePreview();
    markUnsaved();
  });

  // Logo Upload
  els.logoInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    state.logo = await readOriginalImage(file);
    populateFormFromState();
    markUnsaved();
    e.target.value = '';
  });
  els.btnRemoveLogo.addEventListener('click', () => {
    state.logo = '';
    populateFormFromState();
    markUnsaved();
  });

  // Selects
  els.gstNote.addEventListener('change', (e) => { state.gstNote = e.target.value; renderCataloguePreview(); markUnsaved(); });
  els.paperSize.addEventListener('change', (e) => { state.paperSize = e.target.value; renderCataloguePreview(); fitPreviewZoom(); markUnsaved(); });
  els.paperOrientation.addEventListener('change', (e) => { state.orientation = e.target.value; renderCataloguePreview(); fitPreviewZoom(); markUnsaved(); });
  els.productsPerPage.addEventListener('change', (e) => { state.productsPerPage = Number(e.target.value); renderCataloguePreview(); markUnsaved(); });
  els.currencySymbol.addEventListener('change', (e) => { state.currency = e.target.value; renderProductList(); renderCataloguePreview(); markUnsaved(); });
  els.globalShowPrices.addEventListener('change', (e) => { state.globalShowPrices = e.target.value; renderCataloguePreview(); markUnsaved(); });
  els.pdfQuality.addEventListener('change', (e) => { state.pdfQuality = e.target.value; markUnsaved(); });

  els.customAccent.addEventListener('input', (e) => { state.customAccent = e.target.value; renderCataloguePreview(); markUnsaved(); });
  els.btnResetAccent.addEventListener('click', () => { state.customAccent = ''; renderCataloguePreview(); markUnsaved(); });

  // Product Modal
  document.getElementById('btnAddProduct').addEventListener('click', () => openProductModal(null));
  document.getElementById('closeProductModal').addEventListener('click', closeProductModal);
  document.getElementById('cancelProductModal').addEventListener('click', closeProductModal);
  document.getElementById('saveProductBtn').addEventListener('click', saveProductFromModal);
  els.prodMrp.addEventListener('input', updateModalDiscountPreview);
  els.prodPrice.addEventListener('input', updateModalDiscountPreview);

  els.prodImagesInput.addEventListener('change', async (e) => { await handleProductImageFiles(e.target.files); e.target.value = ''; });
  els.prodImageDropzone.addEventListener('dragover', (e) => { e.preventDefault(); els.prodImageDropzone.classList.add('dragover'); });
  els.prodImageDropzone.addEventListener('dragleave', () => { els.prodImageDropzone.classList.remove('dragover'); });
  els.prodImageDropzone.addEventListener('drop', async (e) => {
    e.preventDefault();
    els.prodImageDropzone.classList.remove('dragover');
    await handleProductImageFiles(e.dataTransfer.files);
  });

  // Rich Text
  document.querySelectorAll('.rt-btn').forEach(btn => {
    btn.addEventListener('click', () => { els.prodDescription.focus(); document.execCommand(btn.dataset.cmd, false, null); });
  });

  // Spec Tables
  document.getElementById('btnAddSpecTable').addEventListener('click', () => {
    modalTables.push({ title: 'Specifications', headers: ['Attribute', 'Value'], rows: [['', ''], ['', '']] });
    renderModalTables();
  });
  document.getElementById('btnAddSampleTable').addEventListener('click', () => {
    modalTables.push({
      title: 'Product Details & Sizing',
      headers: ['Model', 'Size / Capacity', 'Material', 'MOQ'],
      rows: [['Standard', '17 Litre', 'Virgin PP', '24 Pcs'], ['Jumbo', '20 Litre', 'Virgin PP', '24 Pcs']]
    });
    renderModalTables();
  });

  // CSV & Bulk Discount
  document.getElementById('btnDownloadSampleCsv').addEventListener('click', downloadSampleCsv);
  document.getElementById('csvImportInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) importProductsFromCsv(file);
    e.target.value = '';
  });

  document.getElementById('btnBulkDiscountModal').addEventListener('click', () => { els.bulkDiscountModal.style.display = 'flex'; });
  document.getElementById('closeBulkDiscountModal').addEventListener('click', () => { els.bulkDiscountModal.style.display = 'none'; });
  document.getElementById('btnApplyBulkDiscount').addEventListener('click', applyBulkDiscount);
  document.getElementById('btnClearDiscounts').addEventListener('click', clearBulkDiscounts);

  // Header & Saved Modal Actions
  document.getElementById('btnSaveCatalogue').addEventListener('click', () => saveCurrentCatalogue(false));
  document.getElementById('btnSavedList').addEventListener('click', openSavedModal);
  document.getElementById('closeSavedModal').addEventListener('click', () => { els.savedModal.style.display = 'none'; });
  document.getElementById('btnExportPdf').addEventListener('click', exportDirectPdf);
  document.getElementById('btnPrintPdf').addEventListener('click', async () => { await saveCurrentCatalogue(true); window.print(); });

  document.getElementById('btnNewCatalogue').addEventListener('click', () => {
    state = createBlankCatalogue();
    populateFormFromState();
    els.savedModal.style.display = 'none';
    markUnsaved();
  });
  document.getElementById('btnDuplicateCurrent').addEventListener('click', async () => {
    const cloned = JSON.parse(JSON.stringify(state));
    cloned.id = 'cat_' + Date.now();
    cloned.catalogueTitle = (cloned.catalogueTitle || 'Catalogue') + ' (Copy)';
    state = cloned;
    populateFormFromState();
    await saveCurrentCatalogue(true);
    els.savedModal.style.display = 'none';
  });
  document.getElementById('btnLoadDemo').addEventListener('click', () => {
    state = createDemoCatalogue();
    populateFormFromState();
    els.savedModal.style.display = 'none';
    markUnsaved();
  });

  // JSON Backup / Restore
  document.getElementById('btnExportJson').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (state.companyName || 'catalogue').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
  document.getElementById('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed || !Array.isArray(parsed.products)) throw new Error('Invalid');
        parsed.id = 'cat_' + Date.now();
        state = parsed;
        populateFormFromState();
        await saveCurrentCatalogue(true);
        alert('Catalogue imported successfully!');
      } catch { alert('Invalid JSON backup file.'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // Zoom
  document.getElementById('btnZoomIn').addEventListener('click', () => { currentZoom = Math.min(1.5, currentZoom + 0.1); applyZoom(); });
  document.getElementById('btnZoomOut').addEventListener('click', () => { currentZoom = Math.max(0.3, currentZoom - 0.1); applyZoom(); });
  document.getElementById('btnZoomFit').addEventListener('click', fitPreviewZoom);
}

async function init() {
  setupPWA();
  bindEvents();
  const saved = await refreshSavedCount();
  if (saved.length > 0) {
    saved.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    state = saved[0];
  }
  populateFormFromState();
  // Re-render once qrcode script has loaded if deferred
  window.addEventListener('load', () => {
    renderCataloguePreview();
    setTimeout(fitPreviewZoom, 80);
  });
  setTimeout(fitPreviewZoom, 80);
}

init();
