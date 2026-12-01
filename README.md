# Scan Buddy

**Scan. Shop. Track. Choose better.**

Scan Buddy is an iOS and Android app for UK shoppers. Scan packaged food to see its nutrition, ingredients, allergens and a product score. As you shop, the basket keeps a running total of nutrition and estimated cost against your budget. Everything works offline-first on the phone, and there's no account.

## Run it

You need Node 20 or newer.

```bash
npm install
npx expo start
```

- **iPhone:** install **Expo Go** from the App Store, then scan the QR code with the Camera app. Your phone and computer must be on the same Wi-Fi.
- **Android:** install **Expo Go** from Google Play and scan the QR code inside the Expo Go app.
- **iOS Simulator:** requires a full Xcode install. Press `i` in the terminal.
- **Android emulator:** requires Android Studio. Press `a` in the terminal.
- **Web:** press `w`. Good for layout checks. Camera scanning only works on a phone, and some Open Food Facts requests can be blocked by the browser (CORS).

Every library the app uses ships with Expo Go, so no custom native build is needed yet.

## Test it

```bash
npm test          # Jest unit tests
npm run typecheck # TypeScript
npx expo-doctor   # dependency and config checks
```

The tests in `src/lib/__tests__` cover:

- **Nutrition:** whole-pack totals, quantities, missing values, items without a pack size, and household averages.
- **Budget:** pence-accurate totals, the 80%, 100% and over-budget levels, money parsing, and budget alerts.
- **Store:** merging the same barcode, quantity limits, finishing and reopening trips, moving list items to the basket, duplicating lists, consent rules, and saving and loading from storage.
- **Diet and alerts:** vegan, gluten, nut and halal checks with their three outcomes, custom ingredients to avoid, optional nutrition alerts, and drink limits.

### Manual test script

1. Start fresh. The welcome screen appears; choose **Skip for now**. Home should work with no settings at all.
2. Scan or type `5000159461122` (Snickers 50g). The product page shows the score, a per-100g/serving/pack switch, allergens and ingredients.
3. Tap **Add to basket** twice. The basket shows one line with quantity 2 and **481 kcal**, which is 2 × 50g at 481 kcal per 100g.
4. Enter a price of £0.85 and a £2 budget. You should see **85% used** and a dismissible alert.
5. Add one more bar. The basket should read **£0.55 over budget** and 722 kcal.
6. In **List**, create a list, add "milk", tick it and tap **Move 1 ticked to basket**. Milk appears in the basket as an item with no nutrition data, and the totals say it wasn't counted.
7. In **Profile**, set 2 adults for 7 days. **Basket → Details** shows the per-person-per-day averages, each labelled as illustrative.
8. In **Profile**, tick consent and turn on **Vegan**, then reopen Snickers. It should show "Potentially unsuitable" with the reason.
9. In **Basket**, tap **Finish and save this shop**. The trip appears in **History → Past shops**, where you can reopen it.

## Architecture

```
src/
  app/                 Expo Router screens (every file is a route)
    index.tsx          Home dashboard
    welcome.tsx        First run (all optional)
    scan.tsx           Camera scanner, torch, manual entry, search fallback
    search.tsx         Product search by name
    product/[code].tsx Product details
    basket.tsx         Smart basket: items, quantities, prices, budget, nutrition
    nutrition.tsx      Basket nutrition dashboard and household averages
    list.tsx           Shopping lists
    compare.tsx        Side-by-side product comparison
    profile.tsx        Diet, allergies, alerts, budget, household, data
    targets.tsx        Optional personal calorie target
    history.tsx        Recent scans, favourites, past shops
  components/          Shared UI (kit.tsx) and the floating nav (BottomNav.tsx)
  lib/                 Logic, no UI. This is what the tests cover.
    nutrition.ts       Pack scaling, basket totals, household averages
    budget.ts          Money in pence, budget levels
    diet.ts            Dietary suitability: suitable / potentially unsuitable / cannot determine
    alerts.ts          Optional product and budget alerts
    score.ts           Product score (Nutri-Score 60, additives 30, organic 10)
    analysis.ts        Traffic lights, allergens, verdict, ingredient flags, halal, swaps
    openFoodFacts.ts   Product data service with a 7-day cache and offline fallback
    offMap.ts          Open Food Facts → app model
    store.ts           Zustand store, saved on the phone with AsyncStorage
```

**State.** A single Zustand store, saved to AsyncStorage on the phone. `createAppStore(storage)` takes the storage as a parameter, so tests can use an in-memory store.

**Product data.** Product data comes through `openFoodFacts.ts`. To add a provider later, add another module that returns the same `Product` shape and choose between them in one place.

**Key data rules**
- **Totals use whole packs.** A basket line counts per-100g value × pack size × quantity. A 500g pack is never counted as 100g. Items without a pack size are left out of the totals, and the screen says how many.
- **Missing values stay missing.** They show as "Unavailable" and are never counted as zero. A total marked "+" is a minimum, because some products don't list that nutrient.
- **Prices are only what the user enters.** The app never presents a price as live or accurate.
- **No allergens listed never means allergen-free.** The product score is kept separate from allergy and diet information.
- **Halal is never declared.** At most the app says no haram ingredients were found, and that the product is not certified.

## Milestones

| | Milestone | Status |
|---|---|---|
| 1 | Scanning, product lookup, nutrition, ingredients, allergens, score | Done |
| 2 | Smart basket with quantities, whole-pack totals, prices and budget | Done |
| 3 | Shopping lists: checklist and detailed modes, list to basket, duplicate | Done |
| 4 | Preferences, consent, dietary checks, optional alerts | Done |
| 5 | Household and shopping-length averages, nutrition dashboard | Done |
| 6 | History, favourites, saved shops, comparison, search | Done |
| 7 | Dark mode | Not started. The theme needs to become dynamic |
| 8 | Optional Supabase account and cross-device sync | Not started |
| 9 | Premium features and subscriptions | Not started. Build only after user testing, as the brief says |
| 10 | Retailer price data | Only with a licensed, verified source |

## Before a production launch

### Services and keys

- **No keys are needed today.** Open Food Facts is free and needs no key; the app identifies itself with a `User-Agent` header.
- **Supabase**, for optional sync later: you'd need a project URL and an anon key. Enable row-level security on every table.
- **Expo / EAS**, for builds and store submissions: an Expo account, an Apple Developer account (£79 a year) and a Google Play developer account ($25 one-off).
- **Crash reporting and analytics**, if wanted (for example Sentry). Keep them privacy-preserving, and never send diet, allergy or halal data.

### Legal and compliance reviews

- **Open Food Facts licence (ODbL).**
  - The app shows attribution.
  - If you store or share product data in your own database, for example in Supabase, the share-alike terms apply to that database.
  - Product images are licensed separately, under CC BY-SA.
- **UK GDPR.**
  - Allergies, diets, measurements and halal preference are health data or special category data. The app asks for explicit consent and keeps them only on the phone.
  - Syncing them to a server would need a Data Protection Impact Assessment (DPIA), a privacy policy, a lawful basis and a way for users to get or delete their data.
  - App Store privacy labels and the Play Store Data Safety form must match what the app actually does.
- **Health and allergen claims.**
  - Have the wording reviewed: "suitable based on available evidence" and "potentially unsuitable" must not read as safety guarantees.
  - The app is not a medical device and must not give personalised dietary advice.
- **Product score and additive list.**
  - The scoring approach is common in the industry, but the additive risk list is Scan Buddy's own and needs review by a nutrition professional.
  - Don't use any competitor's name, scores or branding.
- **Nutri-Score.** Nutri-Score grades come from Open Food Facts. Showing the official Nutri-Score logo has its own usage rules.
- **Halal.** Never present the app's result as certification. If certification data is added later, take it from recognised certifying bodies.
- **Prices and retailers.**
  - Don't show supermarket prices or availability without a licensed source.
  - Open Food Facts `stores` data is crowd-sourced and shown only as "listed shops".
- **Trademarks.** Check that the "Scan Buddy" name is available in the UK before launch.

## Known limits

- **Pack sizes and nutrition** are only as good as Open Food Facts. Some products have no pack size, so they're left out of the totals.
- **Alternatives** come from same-category search. They are often limited, and the search service is sometimes busy.
- **Children count as one person** each in household averages.
- **The app has not been tested on a physical device** yet.
