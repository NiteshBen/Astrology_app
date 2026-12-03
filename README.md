# Grahmitr

Grahmitr is a mobile-friendly Vedic astrology website. Phase 1 provides a public Janam Kundli calculator, a South Indian D1 chart, and a table of graha placements. Phase 2 adds a public Today & Panchang page with city-local lunar and solar timings. Phase 3 adds Kundli Matching with an eight-factor breakdown for two birth records. The tools run in the browser without an account or a server that receives birth details.

The English brand is **Grahmitr** and the Hindi brand is **ग्रह मित्र**. See the [seven-phase implementation roadmap](docs/Grahmitr-Roadmap.pdf) for milestones, acceptance checks and release status.

## Phase 5 weekly readings

Generate a timed Kundli or open the fictional profile from Account, then choose **Your weekly reading**. Previous, current and next weeks run Monday through Sunday in the birthplace time zone. The reading uses the Sun and Mercury at Monday local noon, applies the Kundli’s Lahiri convention, and counts whole-sign houses from the birth ascendant. Each reflection shows its planet, sign and house. Birth time is required for these houses. All calculations and interpretations run in the browser in English and Hindi.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The build creates a static website in `dist/`. Relative asset URLs support hosting under a repository path.

## Browser regression tests

```sh
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
```

Playwright starts both Vite development mode and a production build served under `/Astrology_app/`. Each runs on desktop Chromium, Firefox and WebKit, plus emulated Android, iPhone and a 320 px viewport. Set `TARA_SITE_URL` to run the same checks against a deployed build. Set `TARA_CHROMIUM_PATH` to use a local Chromium executable and run only the Chromium profiles.

The **Website regression tests** workflow checks both local build modes on pushes. It checks the published site after a successful Pages deployment. A manual run checks all three environments.

## Language

Both pages offer an English/Hindi toggle. The browser stores only the language preference. The bundled location catalogue retains its original spelling for places without Hindi aliases. Native date and time pickers may follow the device language.

## Calculation conventions

- Astronomy Engine calculates geocentric planetary and lunar positions. A mean Lahiri offset, approximated by a precession polynomial, converts the longitudes to the sidereal zodiac.
- The chart uses mean lunar nodes and whole-sign houses. The Moon's longitude determines its nakshatra and pada. The ascendant uses local sidereal time and the selected city's latitude and longitude.
- The bundled city-timezones catalogue supplies city centres and IANA time-zone IDs. The browser's time-zone data converts historical local times. A repeated or skipped clock time requires correction or the unknown-time option.
- The form accepts dates from 1900 through today within the engine's supported range of 1900–2100. Unknown time uses local noon and hides the ascendant and houses. The Moon's sign, nakshatra, and pada may differ at the actual birth time.
- Chart values near boundaries may differ from tools that use another city centre, ephemeris, ayanamsha, node model, or time-zone database.

## Panchang conventions

- The selected city's IANA time zone defines the date and its civil-day boundaries. Today follows that city, and browsing a different date keeps that date selected when switching cities.
- Tithi changes at multiples of 12° of geocentric Moon–Sun elongation. The page shows the tithi at sunrise, the current tithi on the city's current date, and transitions during the selected date.
- Sunrise and sunset use a standard unobstructed horizon at sea-level observer elevation. Rahu Kaal uses the customary weekday segment of eight equal daylight parts. Abhijit is the central fifteenth of daylight and is omitted on Wednesday. Brahma Muhurat runs from 96 to 48 minutes before sunrise.
- Regional conventions and local terrain can produce different displayed timings. Polar days can lack sunrise or sunset. The page marks unavailable events and intervals.

## Kundli Matching conventions

Kundli Matching uses the same geocentric Lahiri Moon longitude as Kundli. The eight scores are Varna (1), Vashya (2), Tara (3), Yoni (4), Graha Maitri (5), Gana (6), Bhakoot (7) and Nadi (8). The groom and bride positions affect Varna, Vashya and Gana.

- The North Indian pairing tables for Vashya, Yoni, Graha Maitri and Gana, and the Nakshatra assignments for Yoni and Gana, are cross-checked against [PyJHora's compatibility reference](https://github.com/naturalstupid/PyJHora/blob/12d4e78b90eacae811fad03bd5937efb42b54131/src/jhora/horoscope/match/compatibility.py). The application implements the scoring directly.
- Varna uses water, fire, earth, then air in descending order. The groom’s rank must be equal to or higher than the bride’s. Tara counts inclusively in both directions and awards 1.5 per direction unless the remainder modulo nine is 3, 5 or 7.
- Vashya uses the actual 15° split in Sagittarius and Capricorn. Bhakoot awards zero for 2–12, 5–9 and 6–8 sign distances. Nadi awards eight for different groups.
- Unknown time uses the entire local civil date. The calculator evaluates each distinct combination of Moon sign, nakshatra and Vashya group, including changes at 0° of Aries. The total range comes from complete possible score combinations. Exact birth times that are skipped or repeated by local clock changes prompt the visitor to change the time or choose unknown time.
- Different Ashtakoota conventions can give different scores. This implementation does not include exceptions to Nadi or Bhakoot, or assess Manglik status.

### Accuracy regression fixtures

The matching accuracy tests use synthetic birth records. Their fixed reference values were generated with Swiss Ephemeris 2.10.03 in Lahiri sidereal mode, Moshier lunar positions, and Python's IANA time-zone conversion. The score fixture uses the reference pairing tables and the conventions above. It tests five boundaries on both sides and checks unknown-time ranges against every UTC minute on the selected local dates, including 23- and 25-hour days. The exact-position assertions allow a 0.01° difference for these cases.

## Temporary demo account

With all four Firebase web config values unset, **Account → Try demo account** opens Asha’s fictional New Delhi birth profile. The sample opens in the regular Kundli calculator. Only a demo flag is kept in session storage. Signing out clears it. Configuring Firebase and rebuilding automatically replaces the demo with the provider-backed account flow. Partial configuration shows an unavailable state.

## Email and mobile sign-in

The Account page uses Firebase Authentication for email/password accounts and mobile sign-in with a one-time SMS code, restore the browser session and sign out. Kundli, Panchang and Matching are available to guests. This step adds authentication only. The site does not save birth profiles to Firebase.

1. In the Firebase console, create or select a project, use **Grahmitr** as the project display name, register a **Web app** named **Grahmitr Web**, and enable **Email/Password**. Enable **Phone** when ready for SMS under **Authentication → Sign-in method**. For real SMS delivery, Firebase requires the Blaze billing plan and an SMS region policy allowing the intended destinations. Email/password can run on Spark. Use the local emulator for phone testing without charges.
2. Under **Authentication → Settings → Authorized domains**, add `niteshben.github.io` for GitHub Pages and `localhost` if using the real provider in development.
3. Copy the Firebase Web app's `apiKey`, `authDomain`, `projectId` and `appId` into the corresponding variables in [`.env.example`](.env.example). For local development put the populated values in `.env.local`. For GitHub Pages add those four names and values as **repository variables** under **Settings → Secrets and variables → Actions → Variables**, then rebuild through **Deploy GitHub Pages**.
4. SMS controls are hidden by default. Once the Phone provider, billing, and allowed regions are configured, set the repository variable `VITE_FIREBASE_SMS_ENABLED` to `true` and rebuild.
5. Open the deployed Account page and test email registration, password recovery, sign-out and returning email sign-in. Test phone verification using a Firebase fictional number before testing real SMS delivery.

These four identifiers are part of Firebase’s public web configuration. Keep provider client secrets and service account credentials in the provider console or a secure server. If the configuration is partially filled in, the Account page shows an unavailable message and the public calculators remain available.

Test the complete sign-in flow locally with `npm run test:auth` after installing Playwright Chromium. Playwright starts a local Firebase Auth Emulator with a demo project and uses synthetic accounts. This test covers sign-in, session restoration and sign-out without contacting the production provider.

## GitHub Pages

In the repository's **Settings → Pages**, choose **GitHub Actions** as the source. The `Deploy GitHub Pages` workflow runs the calculation tests, builds the site, and tests that exact artifact in Chromium, Firefox and WebKit before publishing on pushes to `main`. If Pages was enabled after the push, dispatch the workflow from the Actions tab.

## Final phase checklist

- [ ] When all seven project phases are complete, remind the project owner to add Google sign-in.

## Report review (Phase 6)

From the homepage footer, open **Birth chart report**. The static site shows the sample and price. To exercise checkout locally with Node 24:

```sh
npm ci
npm run reports:review
```

Open `http://127.0.0.1:4326/Astrology_app/`. Select a fictional reviewer and birth profile. Simulate a payment, watch the receipt and shelf, then deliver and reopen the report. You can cancel a pending checkout, fail payment or delivery, request support, and retry delivery. Switch reviewers or sign out and return to check access. The price of ₹199 and the in-shelf format are proposals for owner review.

The loopback service saves synthetic orders in SQLite in a private temporary directory. Set `REPORT_REVIEW_DB` to a private writable database path outside the website to reuse it on restart. A browser cookie identifies the local review session for one day. Support requests are flags attached to the order in this database. Staff review, refund processing and customer contact details require an operator before sale.

The default service makes no payment-provider calls. Its optional Stripe sandbox adapter accepts only a server-side `REPORT_STRIPE_TEST_KEY` and `REPORT_STRIPE_WEBHOOK_SECRET`. When staging test credentials are available, the local Stripe CLI can forward Checkout Session completed, async payment succeeded/failed, and expired events to `/Astrology_app/review-api/webhook` on that loopback origin. Browser returns only reopen the shelf. The service verifies the event signature, session binding, payment status, amount and currency before releasing the report. Never put these keys in Vite variables or the static site. Run `npm run test:reports` for the local purchase journey and `npm test` for order, restore and provider-contract tests.

See [the release review](docs/Release-review.md) for phase status and launch dependencies.
