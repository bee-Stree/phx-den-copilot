# PHX → DEN Co-Pilot

Mobile-first, 100% offline-first Progressive Web App (PWA) for a winter full-day road trip from **Scottsdale, AZ** to **Sunnyside, Denver, CO** for two phones (Driver + Co-Pilot) and one dog in a **2022 MINI JCW Countryman ALL4**.

## Key Features
- **100% Offline PWA**: Valid `manifest.json` + build-generated Service Worker (`sw.js`) that precaches all HTML, CSS, JS, and icon assets on first load. Zero external font, icon, or map tile CDNs.
- **Two-Phone Co-Pilot Sync (Zero Backend)**: Encodes route, departure time, check-ins, dog timer, MPG, and buffer settings into a compact `#sync=...` link with an offline-generated inline SVG QR code and Web Share / clipboard copy.
- **Morning-Of Route Picker & Flagstaff Pivot**: Compare **Central (Durango & Wolf Creek Pass)**, **Eastern (Albuquerque & I-25)**, and **Western (Moab & I-70)** routes; Scottsdale & Flagstaff check-ins carry over if you pivot at Flagstaff.
- **Sticky Driving HUD**: Route chip, dynamic departure time picker, live schedule drift, projected Denver arrival ETA, and color-coded 4-hour dog break countdown timer.
- **MINI JCW 91+ Fuel Planner & Live Dash Gauge Check**: 16.1-gal tank model with 24/26/28/30 MPG presets, `<25%` (~4.0 gal) reserve alerts, remote 91-octane warnings, and interactive 8-bar MINI fuel gauge buffer checker.
- **Conditions & Prep**: Quick links to AZ511, COtrip, NMRoads, and UDOT Traffic plus a persistent pre-flight checklist.

## Local Development
```bash
npm install
npm run dev
```

## 1-Click Static Deployment

### GitHub Pages
1. Push this directory to a GitHub repository (`main` branch).
2. In GitHub **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` builds and publishes `dist/` automatically (using `base: './'` so any subpath works out of the box).

### Cloudflare Pages
1. Connect your repository in **Cloudflare Dashboard → Workers & Pages → Create → Pages**.
2. Set **Build command** to `npm run build` and **Build output directory** to `dist`.
3. Click **Save and Deploy**.
