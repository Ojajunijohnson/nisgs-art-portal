# Publishing NISGS ART as an app (Microsoft Store + Android)

The portal is now an installable **Progressive Web App (PWA)**: it has a web
app manifest, app icons, a service worker and an offline page. The store apps
are thin wrappers around the live site, so **any change you deploy to Vercel
appears in the apps right away** without publishing a store update.

The store packages are made with **PWABuilder** (free, by Microsoft):
<https://www.pwabuilder.com>

---

## Step 0: deploy these changes

Commit and push to `main` so Vercel deploys. Then check these in a browser:

- <https://nisgs-art-portal.vercel.app/manifest.webmanifest> (shows the app's name and icons)
- <https://nisgs-art-portal.vercel.app/sw.js> (the service worker)
- In Chrome or Edge, an **Install app** icon appears in the address bar.

---

## Step 1: generate the packages

1. Open <https://www.pwabuilder.com>, paste `https://nisgs-art-portal.vercel.app`
   and click **Start**.
2. The report card should show the manifest and service worker as found.
3. Click **Package for stores**.

---

## Android (APK for direct download, AAB for Google Play)

1. In PWABuilder choose **Android → Generate Package**.
2. Options:
   - **Package ID**: e.g. `app.vercel.nisgs_art_portal.twa`. Pick it once and
     never change it: it is the app's permanent identity on Google Play.
   - **App name**: `NISGS ART Portal`, **Short name**: `NISGS ART`
   - **Signing key**: *Create new* (the default).
3. Download the zip. It contains:
   - `*.apk`: install it directly on phones (share the file or host it for download)
   - `*.aab`: upload it to Google Play (Play requires AAB, not APK)
   - `signing.keystore` + `signing-key-info.txt`: **back these up somewhere
     safe**. Without them you can never update the app.
   - `assetlinks.json`: needed in the next step.

### Remove the browser address bar (Digital Asset Links)

Until the site proves it owns the app, Android shows a small URL bar at the top
of the app. The site already serves `/.well-known/assetlinks.json` and fills it
in from two environment variables:

1. Open the `assetlinks.json` from the PWABuilder zip and copy `package_name`
   and the `sha256_cert_fingerprints` value.
2. In **Vercel → Project → Settings → Environment Variables** (Production) add:
   - `ANDROID_PACKAGE_NAME` = the package ID, e.g. `app.vercel.nisgs_art_portal.twa`
   - `ANDROID_SHA256_FINGERPRINTS` = the fingerprint, e.g. `AB:CD:...:EF`
3. **Redeploy** (the file is built at deploy time), then open
   <https://nisgs-art-portal.vercel.app/.well-known/assetlinks.json> to check it.

**Google Play also signs your app with its own key.** After you upload the AAB,
go to Play Console → your app → **Test and release → App integrity → App
signing** and copy the *App signing key certificate* SHA-256. Add it to the
same variable with a comma between the two:

```
ANDROID_SHA256_FINGERPRINTS=AA:BB:...:11,CC:DD:...:22
```

Then redeploy again.

### Google Play listing

1. Create a developer account at <https://play.google.com/console> (one-time US$25 fee).
2. **Create app**, then upload the `.aab` under *Production* (or *Internal testing* first).
3. Fill in the store listing: description, screenshots (at least 2 phone
   screenshots), a 512×512 icon (use `public/icons/icon-512.png`) and a
   1024×500 feature graphic.
4. You need a **privacy policy URL**. The app collects student accounts and
   uploads, so Play requires one. Use <https://nisgs-art-portal.vercel.app/privacy>.
   For Play's *account deletion* question, give the same URL: section 6 explains how to request it.
5. Complete *App content* (data safety, content rating, target audience).
6. New personal developer accounts must run a **closed test with at least 12
   testers for 14 days** before Google allows a public release.

---

## Microsoft Store (Windows)

1. Create a developer account at <https://partner.microsoft.com/dashboard>
   (individual accounts are free or low cost; company accounts have a fee).
2. In Partner Center: **Apps and games → New product → MSIX or PWA app**, and
   reserve the name `NISGS ART Portal`.
3. Open the product, go to **Product management → Product identity** and copy:
   - Package/Identity Name
   - Publisher ID (`CN=...`)
   - Publisher display name
4. In PWABuilder choose **Windows → Generate Package** and paste those three values.
5. Download the zip and upload the `.msixbundle` (and `.classic.appxbundle` if
   included) in your Partner Center submission under **Packages**.
6. Fill in the listing (description, at least one screenshot, age rating,
   privacy policy URL: <https://nisgs-art-portal.vercel.app/privacy>) and submit. Review usually takes 1 to 3 business days.

To test on your own PC before submitting, PWABuilder's zip has a test package
and instructions for sideloading it.

---

## What changed in the code

| File | Purpose |
| --- | --- |
| `app/manifest.ts` | Web app manifest: name, colours, icons, shortcuts |
| `public/icons/*` | App icons, including maskable icons for Android |
| `public/sw.js` | Service worker: live pages, cached static files, offline fallback |
| `public/offline.html` | Screen shown when there is no internet |
| `app/service-worker-register.tsx` | Registers the service worker (production only) |
| `app/layout.tsx` | Real page title, theme colour, Apple icon |
| `next.config.ts` | No-cache headers for `sw.js` so updates arrive immediately |
| `app/.well-known/assetlinks.json/route.ts` | Android Digital Asset Links from env vars |

If you change `public/sw.js`, bump `CACHE` (e.g. `nisgs-art-v2`) so old caches are cleared.
