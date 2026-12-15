---
name: commit
description: Commit the current changes of this repository (Fisher Price record maker). Use when asked to commit, to commit all changes, or to save work to git.
---

# Committen in deze repository

Volg deze stappen, in deze volgorde.

1. **Bekijk wat er gewijzigd is**: `git status --short` en `git --no-pager diff --stat`. Controleer of er niets bij zit dat niet in git hoort (`node_modules/`, `dist/`, `*.log`, tijdelijke bestanden, geheimen of tokens). Zet zulke bestanden niet in de commit; voeg ze eventueel toe aan `.gitignore`.
2. **Test**: draai `npm test`. Draai bij wijzigingen in `web/`, `vite.config.js` of `package.json` ook `npm run build`. Commit niet als dit faalt, tenzij de gebruiker dat uitdrukkelijk vraagt.
3. **Splits indien zinvol**: hoort de wijziging bij meerdere losse onderwerpen, maak dan meerdere commits. Staat de gebruiker toe alles in één keer te committen ("commit alle changes"), dan mag het in één commit als het één samenhangend onderwerp is.
4. **Stage**: `git add -A` (of gericht `git add <pad>`). Controleer met `git status --short`.
5. **Schrijf het bericht**:
   - Onderwerpregel in het Engels, gebiedende wijs, hoofdletter, geen punt, maximaal ca. 72 tekens (bijv. `Run the record maker entirely in the browser`).
   - Lege regel, daarna een korte uitleg van het *waarom* en de belangrijkste onderdelen. Wikkel regels af rond 72 tekens.
   - Sluit altijd af met deze regel (na een lege regel):

     ```
     Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
     ```
6. **Commit** met een bestand of meerdere `-m`-opties, zodat het bericht niet door shell-quoting wordt verminkt. In PowerShell: schrijf het bericht naar een tijdelijk bestand buiten de repository (bijv. in `$env:TEMP`) en gebruik `git commit -F <bestand>`; ruim dat bestand daarna op.
7. **Controleer**: `git --no-pager log -1 --stat` en `git status --short` (moet schoon zijn).
8. **Pushen** alleen als de gebruiker daar om vraagt. Een push naar `main` start de GitHub Pages-workflow (`.github/workflows/pages.yml`).

Niet doen: `--no-verify`, `--amend` of force-push zonder uitdrukkelijke vraag; geen geschiedenis herschrijven.
