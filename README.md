# Truck tegen Truck

**[Speel de game](https://mikalexandros.github.io/Food-truck-fight/)** (op een computer met muis)

Een 3D-spel voor twee spelers in de browser. Jullie staan tegenover elkaar op een festivalplein, elk in je eigen foodtruck. Koop in, bedenk recepten, kook, reken af en houd na drie dagen de meeste winst over.

![Het festivalplein met beide trucks](docs/screenshots/fase-5-plein.png)

## Zo speel je

1. Eén speler maakt een kamer en stuurt de link (of de code van 4 letters) naar de ander.
2. **Hints**: welk land, welk weer en waar het publiek van houdt.
3. **Inkopen** bij de groothandel. Je begint met €500.
4. **Voorbereiden**: stel recepten samen, kies prijzen en snijd en gril alvast.
5. **Verkopen**: open het luik, bouw de bestellingen, neem het geld aan en geef zelf wisselgeld.

### Klanten en cijfers

- Bezoekers lezen eerst de menuborden en bestellen alleen als ze iets echt lekker vinden. In hun tekstballon zie je wat ze missen.
- Na het eten geven ze een cijfer van 1 tot 10 op de **recensiezuil** midden op het plein. Goede cijfers trekken klanten; bij een 9 of 10 krijg je fooi.
- Het cijfer hangt af van smaak, kookkwaliteit, bakje, wachttijd en wisselgeld.
- **Snijden**: klik als het streepje in het groene vlak staat. **Grillen**: draai om en haal eraf in het groene vlak.
- **Bakjes** koop je bij de groothandel en pak je uit het rek achter je. Zet ze op een onderlegger en bouw het gerecht erin. Zonder bakje krijgt de klant een servet, en dat kost punten.
- Je menu heeft plek voor 6 gerechten. Het receptenboek toont alle klassiekers.
- Geld, omzet en winst van je tegenstander blijven geheim; de server stuurt ze niet mee.

Na drie dagen krijgt de speler met de meeste winst 1 punt. Je geld gaat mee naar het volgende festival. Wie minder dan €300 heeft, wordt door een sponsor aangevuld tot €300.

| Besturing | |
|---|---|
| WASD of pijltjes | Lopen (met Shift: rennen) |
| Muis | Rondkijken |
| Linkermuisknop of E | Pakken, neerleggen, snijden, omdraaien, geven |
| Rechtermuisknop | Munt terugleggen |
| Tab | Groothandel of menukaart |
| R | Klaar met voorbereiden |
| M | Muziek aan of uit (of de knop linksboven) |
| Esc | Pauzemenu en geluid (de klok loopt door) |

Speel met een muis op een computer. Aanraakschermen worden niet ondersteund.

## Op je eigen computer draaien

Nodig: [Node.js](https://nodejs.org) 22 of nieuwer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. Om alleen te testen: open twee browservensters, of ga naar http://localhost:5173/?solo om zonder tegenstander rond te kijken.

## Online zetten

### GitHub Pages (zonder server of extra account)

De game staat gebouwd in de map `speel` en GitHub Pages publiceert die vanaf `main`. De browser van wie de kamer maakt draait de spelregels; de ander verbindt rechtstreeks (p2p, WebRTC). De gratis PeerJS-dienst brengt de twee browsers met elkaar in contact.

- Wie de kamer maakt, houdt het tabblad open en ververst niet. Anders stopt het spel. De ander mag wel verversen.
- Op strenge netwerken (school, werk) kan een rechtstreekse verbinding geblokkeerd zijn.
- De maker van de kamer heeft de hele spelstand in zijn browser. In beeld blijft het geld van de ander geheim, maar een handige speler zou het kunnen opzoeken.

Na een wijziging in de code bouw je de map opnieuw en commit je hem mee:

```bash
npm run build:github
```

### Met een eigen server (optioneel)

Voor een aparte spelserver is dit project ingericht voor [Render](https://render.com).

#### Stap 1: game en server samen op Render

1. Maak een account op [render.com](https://render.com) en log in met GitHub. Render kan om een betaalkaart vragen.
2. Kies **New** en dan **Blueprint**, en selecteer deze repository. Render leest `render.yaml`.
3. Bevestig, en wacht tot de service "Live" is.
4. Open het adres dat Render toont, bijvoorbeeld `https://truck-tegen-truck.onrender.com`. Maak een kamer en deel de link.

Goed om te weten over het gratis pakket:

- Na 15 minuten zonder bezoek gaat de server slapen. De eerste speler wacht daarna ongeveer een minuut; het spel meldt dat.
- Tijdens het spelen blijft de server wakker.
- Kamers staan in het geheugen. Bij een herstart of nieuwe versie stoppen lopende spellen.

#### Stap 2 (optioneel): GitHub Pages met deze server

De game laadt dan direct, ook als de server nog slaapt.

1. Ga in GitHub naar **Settings > Pages** en kies bij Source **GitHub Actions**.
2. Ga naar **Settings > Secrets and variables > Actions > Variables** en maak de variabele `SERVER_URL` met het Render-adres.
3. Start bij **Actions** de workflow **GitHub Pages**, of push naar `main`.

Zonder `SERVER_URL` wordt de workflow overgeslagen.

## Opbouw van de code

| Map | Inhoud |
|---|---|
| `shared/game` | Alle spelregels, zonder 3D of netwerk: keuken, klanten, betalen, recepten |
| `shared/countries` | Eén bestand per land: ingrediënten, smaken, prijzen, hints |
| `shared/config.js` | Tijden, bedragen en grenzen |
| `shared/net` | Kamers, voor de server en voor p2p |
| `server` | WebSockets. De server beslist over alles; browsers sturen alleen handelingen |
| `client/src` | 3D-wereld, trucks, handen, geluid en schermen |
| `tests` | Tests van regels, economie en server |

```bash
npm test
```

### Een land toevoegen

1. Maak `shared/countries/<land>.js` naar het voorbeeld van `mexico.js` en meld het aan in `index.js`.
2. Maak de modellen van de ingrediënten in `client/src/food/<land>.js` en meld ze aan in `models.js`.
3. Maak de aankleding in `client/src/world/themes/` en meld die aan in `client/src/world/festival.js`.

## Beeld en geluid

De geparkeerde auto's en de motor zijn CC0-modellen van [Kenney](https://www.kenney.nl). Alle andere 3D-modellen, geluiden en muziek zijn voor dit spel in code gemaakt. Lettertypen: Lilita One en Nunito (SIL Open Font License).
