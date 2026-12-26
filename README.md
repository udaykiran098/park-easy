# ParkEasy

> Find Parking. Book in Seconds. List Your Space & Earn.

ParkEasy is a full-stack, mobile-first parking rental web application (installable PWA) built for India on a **₹0 free-tier stack**.

## Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS 3, React Router 7, Lucide Icons, Leaflet + OpenStreetMap, QRCode
- **Backend:** Netlify Functions (serverless Node.js ESM)
- **Auth & Database:** Firebase Spark Plan (Google Sign-In + custom-token Email OTP, Cloud Firestore)
- **Emails:** Brevo Transactional API
- **Geocoding:** Server-proxied Nominatim (max 1 req/sec global throttle + 24h Firestore cache, no search-as-you-type)
- **Photos:** Signed Cloudinary uploads when configured, or clearly labelled **Demo Photo Mode** (client-side compressed WebP/JPEG) when keys are skipped
- **Payments:** Razorpay Test Mode when configured, or clearly labelled **Demo Payment Mode** (same server-side hold, signature verification, and auto-refund state machine) when keys are skipped

## Local Development
```powershell
npm.cmd install
npm.cmd run dev        # Frontend only at http://localhost:5173
# OR with Netlify CLI to run Functions locally:
npx netlify-cli dev    # Full app + /api/* at http://localhost:8888
```

## Production Build & Secret Audit
```powershell
npm.cmd run build
node scripts/check-no-secrets.mjs
```

## Deploy to Netlify (₹0 Free Tier)
1. Push this repository to GitHub (confirm `.env` is NOT committed — it is blocked by `.gitignore`).
2. In **Netlify** (`https://app.netlify.com/`), click **Add new site** -> **Import an existing project** -> select your GitHub repo.
3. Build settings are auto-detected from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
4. Import your environment variables:
   - Go to **Site configuration** -> **Environment variables** -> **Add a variable** -> **Import from a `.env` file**.
   - Paste the contents of your local `.env`, set `SITE_URL` to your live `https://<site>.netlify.app` URL, and click **Import variables**.
   - Ensure `VITE_*` variables are enabled for **Builds**, and server variables (`FIREBASE_*`, `BREVO_*`, `OTP_HMAC_SECRET`, `ADMIN_EMAIL`, etc.) are enabled for **Functions** (or All scopes).
5. **Firebase Authorized Domain:** In Firebase Console -> **Authentication** -> **Settings** -> **Authorized domains**, add your Netlify domain (`<site>.netlify.app`).
6. **Deploy strict Firestore Rules & Indexes:**
   - Install/use Firebase CLI: `npx firebase-tools deploy --only firestore:rules,firestore:indexes`
   - Or paste the contents of `firestore.rules` into Firebase Console -> **Firestore Database** -> **Rules** -> **Publish**.
7. **Grant Admin Role (one-time):**
   - Sign in once on the live site using your `ADMIN_EMAIL` account.
   - Locally run: `npm.cmd run set-admin`
   - Sign out and sign back in to refresh your admin claim.
8. Trigger a fresh deploy in Netlify (**Deploys** -> **Trigger deploy** -> **Clear cache and deploy site**).

## Optional Upgrades (Later)
- **Cloudinary Signed Uploads:** Add `VITE_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `.env` / Netlify.
- **Razorpay Test Mode:** Add `VITE_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`, then point a Razorpay webhook to `https://<site>.netlify.app/api/bookings-webhook` for `payment.captured` and `order.paid`.

## End-to-End Test Checklist
- [ ] **Theme & i18n:** Light/dark mode persists; English, Telugu, Hindi switch cleanly.
- [ ] **Responsive:** Check `360px`, `768px`, and `1280px` viewports with zero horizontal overflow.
- [ ] **Auth:** Google Sign-In works; Email OTP sends via Brevo, rejects wrong codes (max 5 attempts), enforces 60s resend cooldown, and issues Firebase custom token.
- [ ] **Owner 3-Step Listing:** Pin on Leaflet map, set car-first capacity & hourly rates, upload photos (Demo Photo Mode or Cloudinary), submit for verification.
- [ ] **Admin:** Verify listing (only accessible to `ADMIN_EMAIL`), inspect users, bookings, and Demo payout requests.
- [ ] **Search & Map:** Explicit address search (Nominatim proxy), GPS locate, price pins, list/split/map toggle, filters, sort, favourites heart.
- [ ] **Booking & Hold:** Server quote (rent + ₹5 fee), 5-min anti-double-booking transaction hold, Demo/Razorpay verification, auto-refund on declined or expired payments.
- [ ] **My Bookings:** Live countdown, QR code, Google Maps directions, extend slot, cancel (>=1h free refund vs <1h non-refundable), download receipt, leave real review after completion.
- [ ] **Owner Studio:** Accept/decline pending booking, check-in driver with `PE-XXXXXX`, mark completed, view real earnings weekly SVG chart, submit Demo payout request.
- [ ] **Security:** `node scripts/check-no-secrets.mjs` reports `0` leaks; `.env` is ignored by Git; unauthenticated requests to protected APIs return `401`.
