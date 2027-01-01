# Catalogue Studio v2 — Product Catalogue Builder (PWA)

A 100% static, installable offline Progressive Web App (PWA) for building, saving, and exporting multi-page product catalogues in all Indian paper sizes — ready for direct deployment on **GitHub Pages**.

## What's New in v2
- **WhatsApp QR & Product Inquiry Links**: Auto-generates crisp client-side WhatsApp QR codes on the Cover & Back Cover, UPI Payment QR on the Back Cover, and clickable "Inquire on WhatsApp" buttons on every product.
- **MRP, Offer Price & Bulk Discount Tool**: Optional strikethrough MRP, automatic `% OFF` badges, one-click Bulk Offer calculator across all products, Offer Valid Till banner, GST notes, and Back Cover terms.
- **Anti-Copy Image Watermarks**: Toggle Diagonal, Tiled, or Corner Badge watermarks with adjustable opacity over all product photos.
- **CSV Bulk Product Import**: Download the included sample CSV template and bulk-import products (including specs tables) in seconds, plus 1-click Duplicate Product & Clone Catalogue.
- **4-Per-Page & 6-Per-Page Grids + Auto Index (TOC)**: Added 2×2 and 2×3 grid layouts, automatic category-grouped Table of Contents with page numbers, Gujarati/Hindi font support, and Print HD vs. WhatsApp Light PDF export modes.
- **Installable Offline PWA**: Pre-configured `manifest.json` (with GitHub Pages-friendly relative paths), PNG app icons, Service Worker (`sw.js`), and an in-app **Install App** button.

## Deploy on GitHub Pages
1. Extract `product-catalogue-studio-v2.zip`.
2. Create a public repository on GitHub (or open your existing repository).
3. Upload **all files and the `icons/` folder** (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `README.md`, `.nojekyll`, and `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`) to the repository root.
4. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
5. Open your HTTPS GitHub Pages URL (`https://<username>.github.io/<repo>/`) — the **📲 Install App** button will appear automatically on Chrome, Edge, and Android!

## Credits
- Developed by **Hit's Blog's** ([@hits_blogs](https://www.instagram.com/hits_blogs)).
- Exported PDF catalogues include a subtle small-text `Catalogue Studio` footer credit on every page.

## What's New in v4
- **Original Full-Size Image Upload (Zero Cropping):** Uploaded product images and company logos are saved at their original resolution without downscaling or frame-cutting. Every photo renders in full (`object-fit: contain`) with an adjustable **Product Page Photo Height** slider (`35–140 mm`).
- **All Uploaded Photos Gallery (Second-to-Last Section):** Automatically displays all product photos uploaded across the entire catalogue right before the Back Cover, with adjustable **Gallery Photo Size (`25–120 mm`)**, **Photos Per Row (`2–5 columns`)**, optional product name captions, and automatic multi-page pagination.
