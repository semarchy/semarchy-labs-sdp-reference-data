(c) Semarchy 2026

# ReferenceData image libraries

## `ReferenceData`: brand kit

The ReferenceData application uses the image library `ReferenceData`: a brand kit in the Semarchy DS-2 palette (navy `#003B72`, sky `#4EADF8` glow and accent, white; tokens in `docs/brand/tokens.json` of the toolkit), replace it with your company's, with a code-tree pictogram (the classification hierarchy).

| File | Used for | Size (viewBox) |
|---|---|---|
| `avatar.svg` | Application avatar | 96 x 96 |
| `logo.svg` | Application logo | 128 x 128 |
| `favicon.svg` | Browser tab icon | 48 x 48 |
| `cover.svg` | Navigation drawer cover (same as GovernanceRules) | 320 x 128 |

Import it as the image library `ReferenceData` before opening the application (Platform administration > Image libraries, or `sem dm admin image-libraries import ReferenceData -i ReferenceData.zip`, the ZIP holding a `ReferenceData` folder with the SVG files).

## `ReferenceDataIcons`: flags and currency icons

Record images of the code sets, so the application does not depend on an external CDN. The display cards and forms build the URL from the code (lower case); a code without an image falls back to an `mdi` icon.

| Files | Used for | Size (viewBox) |
|---|---|---|
| `<iso2>.svg` (31: at … us) | Country flag, 4:3: grid tiles and the Flag field of the Country form | 640 x 480 |
| `<iso2>-sq.svg` (31) | Country flag, square: avatar of the Country display card; also the Language flag (representative country: en → gb, sv → se, da → dk, ja → jp, zh → cn, cs → cz, el → gr, sl → si, nb → no, otherwise the same code) on the Language and translation cards | 512 x 512 |
| `<iso4217>.svg` (12: eur, usd, gbp, chf, cad, jpy, sek, dkk, nok, pln, czk, huf) | Currency icon: the symbol (`Currency.Symbol`) in a circle, in the brand kit colours (navy `#003B72` ring, `#184E86` disc, sky `#4EADF8` circle) | 96 x 96 |

The paths are stable: other data products can reference the same library for their copies of Country and Language.

Import: `node <plugin>/tools/sdp-bridge.mjs brand pack ReferenceData/resources/image-libraries/ReferenceDataIcons --out ReferenceDataIcons.zip`, then `sem dm admin image-libraries import ReferenceDataIcons -i ReferenceDataIcons.zip`. A new demo country needs its two flag files; a new currency its icon (generated, see below).

**Flags: third-party, MIT licence.** Taken from [flag-icons](https://github.com/lipis/flag-icons) 7.2.3 (`flags/4x3/` and `flags/1x1/`, via cdn.jsdelivr.net/npm/flag-icons@7.2.3), copyright (c) 2013 Panayiotis Lipiridis, released under the MIT License, which allows use, copy, modification and redistribution provided the copyright and permission notice are kept:

> The MIT License (MIT). Copyright (c) 2013 Panayiotis Lipiridis. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Modification: the flags of CN, IN, JP, PT, SI and US were flattened (`<use>`, `<defs>`, clip paths and the star markers of US replaced by plain shapes, ids removed), because the platform renders `url()` references black; the drawing is unchanged.

**Currency icons: generated**, the symbol drawn as SVG text (Roboto, Arial or sans-serif, as installed on the viewer's machine).
