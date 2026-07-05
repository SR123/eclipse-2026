# Total Solar Eclipse — 12 August 2026 · Interactive Simulator

An interactive web app that lets you explore the **total solar eclipse of 12 August 2026**
from any location on Earth. Click anywhere on the map to see when the eclipse begins, how
long totality lasts (or what percentage of the Sun is covered for a partial eclipse), and
press **play** to watch the Moon's shadow sweep across the globe in real motion.

## Features

- **Interactive map** (Leaflet) with the computed **path of totality**, the **central line**,
  and the Moon's **umbra + penumbra** that animate across the Earth over time.
- **Click any location** (or use the lat/lon box / quick‑pick cities) to get its local
  circumstances:
  - Partial begins (C1), **totality begins (C2)**, maximum, totality ends (C3), partial ends (C4)
  - **Duration of totality**
  - For locations outside the path: the **percentage of the Sun covered** (obscuration) and the
    eclipse **magnitude**
  - Sun altitude at maximum (flags when the Sun is below the horizon)
- **"View from here" sky simulation** — a to‑scale Sun/Moon disk you can scrub through time,
  showing the partial crescent and the corona at totality.
- **Auto time‑zone** display (Greenland / Iceland / UK‑Portugal / Spain), switchable.

## How it works

All circumstances are computed **live in the browser** from the official **Besselian elements**
published by NASA/GSFC (F. Espenak) for this eclipse, using the standard method from Meeus,
*Astronomical Algorithms* (ch. 54). No external API calls — the math is in
[`eclipse.js`](eclipse.js).

- Reference time `t0` = 2026‑Aug‑12 18:00:00 TDT, ΔT = 71.4 s.
- The path of totality is built from the *same* forward model used for the click read‑outs, so
  the drawn band and the per‑location data are always consistent.

### Validation

Computed values were checked against NASA and timeanddate.com:

| Quantity | This app | Reference |
|---|---|---|
| Peak eclipse magnitude | 1.0386 | 1.0386 (NASA) |
| Max totality duration | 2m 16s | 2m 18.2s (NASA) |
| Reykjavík maximum | 17:48:49 UT | 17:48:48 UT (timeanddate) |
| Valencia / Palma / Oviedo max times | match to the minute | NASA |

> **Accuracy note.** Timings and central‑path values are accurate. The published polynomial
> elements are a low‑order fit, so right at the **edge of the path** (where totality duration
> approaches zero, e.g. downtown Reykjavík) the computed duration is very sensitive and can
> differ from full‑ephemeris sources by tens of seconds. For critical travel planning, confirm
> against [NASA](https://eclipse.gsfc.nasa.gov/) or [timeanddate.com](https://www.timeanddate.com/eclipse/solar/2026-august-12).

## Running locally

It's a static site — no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8126
# then open http://localhost:8126
```

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `styles.css` | Styling (dark theme) |
| `eclipse.js` | Astronomy: Besselian‑element computations |
| `app.js` | Map, animation, interaction, sky view |

## Credits & data

- Besselian elements & eclipse predictions: **NASA/GSFC, Fred Espenak** —
  <https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2026Aug12Tbeselm.html>
- Overview reference: <https://nationaleclipse.com/overviews/2026-total-solar-eclipse-overview.html>
- Map tiles: © OpenStreetMap contributors, © CARTO · Map library: [Leaflet](https://leafletjs.com/)

## License

MIT — see [LICENSE](LICENSE).
