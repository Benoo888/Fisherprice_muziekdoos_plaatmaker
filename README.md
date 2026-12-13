# Fisher Price muziekdoos-plaatmaker (platenspeler 2203)

Webapplicatie die een MIDI- of MP3-bestand omzet naar een afspeelplaat voor de Fisher Price muziekdoos-platenspeler, als printbare `.stl`.

## Starten

```powershell
npm install
npm start          # ontwikkelserver op http://localhost:5173
npm run build      # maakt de statische site in dist/
npm run preview    # bekijk de gebouwde site lokaal
npm test
```

Vereist Node.js 18 of nieuwer (alleen om te bouwen; de site zelf draait volledig in de browser).

## Online zetten

De hele app draait in de browser van de bezoeker: er is geen server nodig en bestanden verlaten de computer van de bezoeker niet. Na `npm run build` is de map `dist/` een gewone statische website. Upload die naar bijvoorbeeld GitHub Pages, Netlify, Cloudflare Pages of een gewone webhost (ook in een submap, de paden zijn relatief). De site moet via `http(s)` geserveerd worden, niet als los bestand geopend.

**GitHub Pages:** [.github/workflows/pages.yml](.github/workflows/pages.yml) test, bouwt en publiceert de site bij elke push naar `main`. Zet eenmalig in de repository onder *Settings → Pages* de bron (*Source*) op **GitHub Actions**.

## Gebruik

1. Kies "Tweezijdige plaat" als je twee songs wilt (Kant A en Kant B, elk met eigen sectie, tempo en titel).
2. Upload een `.mid`/`.midi` of `.mp3`. MIDI-sporen kun je aan/uit zetten (slagwerk wordt overgeslagen).
3. De notenbalk toont alleen de 16 speelbare tonen. Noten worden automatisch getransponeerd (halve tonen, handmatig te overrulen) en afgerond naar de dichtstbijzijnde speelbare toon. Blauw = exact, oranje = aangepast, grijs met rode rand = weggelaten omdat de pinnen te dicht op elkaar zouden komen.
4. Sleep over de notenbalk (of vul start/einde in) om een sectie te kiezen. De rode stippellijn en de balk eronder tonen de limiet van de plaat.
5. Het **tempo** bepaalt hoeveel muziek op een kant past: 100% = originele snelheid, hoger = sneller en dus meer muziek op 360°, lager = langzamer en minder muziek.
6. Voer een titel in; die komt verhoogd (0,8 mm) in de middenholte, zonder de gaten te bedekken.
7. "Afspelen" laat de plaat horen zoals hij gespeeld wordt (zelfde noten, tempo en limiet). Daarna "STL downloaden".

MP3 → noten is een best-effort melodieherkenning (dominante toon). MIDI geeft het beste resultaat.

## Afmetingen en aannames

De geometrie komt uit het referentiemodel `One_Call_Away.scad` (Fred's Fisher Price record creator): schijf R 60,58 mm × 5 mm, 11 groeven (2 mm breed, 1,2 mm diep), pinnen 1,2 × 1 mm, 4 aandrijfgaten, middenholte R 25,6 mm. Een kant is één omwenteling (360°). De gegenereerde STL is vergeleken met het referentie-STL (zelfde afmetingen, vergelijkbaar volume, watertight).

Wat **niet** met zekerheid bekend was, staat in [src/core/player.js](src/core/player.js) en in de speler-instellingen in de webinterface:

- **Toontabel**: 16 slots (8 groeven × 2, binnen naar buiten). Standaard is dit C-majeur oplopend vanaf C4 (`diatonicTones(60)`). Past dit niet bij jouw speler, pas `tones` aan (MIDI-nummer per slot).
- **Seconden per omwenteling**: standaard 30 s. Dit bepaalt de limiet (`rotatietijd × tempo / 100`).
- **Draairichting**: standaard loopt de tijd mee met oplopende hoek; omkeren kan met "Draairichting omkeren".
- **Minimale ruimte tussen pinnen**: 1,2 mm.

**Kalibreren:** download de *Testplaat (toonladder)* en print die. Hij speelt alle 16 tonen één voor één van laag naar hoog. Klinkt het omgekeerd of verkeerd, pas dan toontabel of draairichting aan.

Tweede kant: de plaat wordt omgedraaid om de x-as; de hoeken van kant B worden daarom gespiegeld zodat de draairichting klopt, en de titel op kant B is gespiegeld zodat hij na het omdraaien leesbaar is.

## Structuur

- `src/core/` – logica voor spelerconfiguratie, transpositie/mapping, tempo → hoek, limietberekening.
- `src/lib/` – MIDI- en MP3-analyse, validatie en STL-generatie met [manifold-3d](https://github.com/elalish/manifold) (CSG) en Roboto Bold voor de titel. Draait in de browser en in Node (tests).
- `web/` – webinterface (vanilla JS/Canvas, WebAudio voor de preview). `worker.js` voert analyse en STL-generatie uit in een Web Worker; `engine.js` is de koppeling daarmee. Gebouwd met [Vite](https://vite.dev) (`vite.config.js`).
- `test/` – tests (`npm test`) inclusief controle tegen het referentiemodel.
- `scripts/` – hulpmiddelen voor tests: Node-variant van de STL-generator, STL-lezer, SCAD-parser en `compare-reference.js` om een gegenereerde plaat met een referentie-STL te vergelijken.
