# Grahmitr

Grahmitr is a mobile-friendly Vedic astrology website. Phase 1 provides a public Janam Kundli calculator, a South Indian D1 chart, and a table of graha placements. Phase 2 adds a public Today & Panchang page with city-local lunar and solar timings. Phase 3 adds Kundli Matching with an eight-factor breakdown for two birth records. The tools run in the browser without an account or a server that receives birth details.

The English brand is **Grahmitr** and the Hindi brand is **ग्रह मित्र**. See the [seven-phase implementation roadmap](docs/Grahmitr-Roadmap.pdf) for milestones, acceptance checks and release status.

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

## GitHub Pages

In the repository's **Settings → Pages**, choose **GitHub Actions** as the source. The `Deploy GitHub Pages` workflow runs the calculation tests, builds the site, and tests that exact artifact in Chromium, Firefox and WebKit before publishing on pushes to `main`. If Pages was enabled after the push, dispatch the workflow from the Actions tab.
