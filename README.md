# Truck tegen Truck

**[Speel de game](https://mikalexandros.github.io/Food-truck-fight/)** (op een computer met muis)

Een 3D-spel voor twee spelers in de browser. Jullie staan tegenover elkaar op een streetfoodfestival, elk in je eigen foodtruck. Koop in, stel je menukaart samen, kook, mix drankjes, reken af en houd na drie dagen de meeste winst over.

![Het festivalplein met beide trucks](docs/screenshots/plein.png)

![Je truck op het plein](docs/screenshots/truck.png)

## Zo speel je

1. Eén speler maakt een kamer en stuurt de link (of de code van 4 letters) naar de ander.
2. Je staat meteen in je truck. Alles wat met plannen te maken heeft doe je op de **laptop** in de barhoek: klik erop of druk op Tab.
3. **Voorbereiden** (4,5 minuut): lees wie er vandaag komt, zet gerechten en drankjes op de kaart, koop in en snijd, gril en kook alvast. Druk op R als je klaar bent.
4. **Verkopen** (4 minuten): open het luik, bouw de bestellingen, neem het geld aan en geef zelf wisselgeld.

Je begint met €500. Na drie dagen krijgt de speler met de meeste winst 1 punt. Je geld gaat mee naar het volgende festival; wie minder dan €300 heeft, wordt door een sponsor aangevuld tot €300.

### De laptop

![De groothandel op de laptop](docs/screenshots/laptop-groothandel.png)

| Tab | Wat je er doet |
|---|---|
| Vandaag | Wie er komt, het weer, de smaakvoorkeur en een checklist voor de verkoop |
| Groothandel | Inkopen: bodems, vlees en vis, groente, zuivel, sauzen, fruit, barproducten, kant-en-klare drankjes en bakjes. Er passen 24 verschillende producten in je truck |
| Menukaart | Tot 6 gerechten: kies zelf ingrediënten of pak een van de 58 klassiekers uit het receptenboek. Je ziet de smaak naast de vraag van vandaag, de kostprijs en de marge |
| Drankkaart | Prijzen van kant-en-klare drankjes en tot 4 eigen drankjes uit het cocktailboek of als eigen mix |

De laptop werkt ook **tijdens de verkoop**: je kunt prijzen wijzigen, gerechten toevoegen of op uitverkocht zetten en bijbestellen. Bijbestellen tijdens de verkoop kost 25% spoedtoeslag.

![De menukaart op de laptop](docs/screenshots/laptop-menukaart.png)

### De keuken

![De kooklijn: grill, pannen, frituur en oven](docs/screenshots/keuken.png)

| Werkplek | Waarvoor |
|---|---|
| Koelkast en voorraadschap | Hier ligt alles wat je bestelt. Open ze en pak wat je nodig hebt |
| Snijplank | Groente en kruiden: klik als het streepje in het groene vlak staat |
| Grill | Vlees, vis, ei, tofu en maïs: één keer omdraaien en eraf halen in het groene vlak |
| Kookpannen | Pasta, rijst en aardappelen |
| Frituur | Friet |
| Pizzaoven | Een opgemaakte pizza moet de oven in. Rauw of verbrand wordt geweigerd |
| Bakjes (12 vakken) | Klaargemaakte ingrediënten. Een vak hoort bij wat erin ligt |
| Opbouwplekken | Zet een bakje neer en leg er de porties in. Zonder bakje krijgt de klant een servet, en dat kost punten |
| Blender en shaker | Doe er 2 tot 4 ingrediënten in, zet hem aan en schenk 3 glazen in. Rechtermuisknop gooit de inhoud weg |
| Kassa | Stop het geld van de klant erin en pak het wisselgeld uit de la |

Een gerecht krijgt zijn vorm van de bodem: tortilla (taco), pizzabodem, broodje, pasta, rijst of friet. Zonder bodem wordt het een bowl. Vers houdt niet eeuwig: wat te lang in een bakje ligt bederft. Tijdens het voorbereiden staat die klok stil; hij gaat pas lopen als de verkoop begint.

### Drankjes

- **Kant-en-klaar**: cola, water, bier, ijsthee en limonade pak je koud uit de koelkast.
- **Blender**: smoothies, milkshakes en bijvoorbeeld een piña colada.
- **Shaker**: cocktails zoals margarita, mojito en daiquiri, of zonder alcohol een virgin mojito of ijskoffie.

Bezoekers bestellen een eigen drankje alleen als je het kunt maken, en betalen er meer voor dan voor een blikje.

![De drankkaart op de laptop](docs/screenshots/laptop-drankkaart.png)

### Klanten en cijfers

![Klanten aan het luik](docs/screenshots/verkoop.png)

- Bezoekers lezen eerst de menuborden en bestellen alleen als ze iets echt lekker vinden. In hun tekstballon zie je wat ze missen.
- Na het eten geven ze een cijfer van 1 tot 10 op de **recensiezuil** midden op het plein. Goede cijfers trekken klanten; bij een 9 of 10 krijg je fooi.
- Het cijfer hangt af van smaak, kookkwaliteit, bakje, wachttijd en wisselgeld.
- Geld, omzet en winst van je tegenstander blijven geheim; de server stuurt ze niet mee.

| Besturing | |
|---|---|
| WASD of pijltjes | Lopen (met Shift: rennen) |
| Muis | Rondkijken |
| Linkermuisknop of E | Pakken, neerleggen, snijden, omdraaien, aanzetten, geven |
| Rechtermuisknop | Munt terugleggen, blender of shaker leeggooien |
| Tab | Laptop openen (Esc sluit hem) |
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
| `shared/countries` | Eén bestand per festival: ingrediënten, gerechten, drankjes, smaken, prijzen, bezoekers |
| `shared/config.js` | Tijden, bedragen en grenzen |
| `shared/net` | Kamers, voor de server en voor p2p |
| `server` | WebSockets. De server beslist over alles; browsers sturen alleen handelingen |
| `client/src` | 3D-wereld, trucks, handen, geluid en schermen |
| `tests` | Tests van regels, economie en server |

```bash
npm test
```

### Een festival toevoegen

1. Maak `shared/countries/<naam>.js` naar het voorbeeld van `streetfood.js` en meld het aan in `index.js`.
2. Maak de modellen van de ingrediënten in `client/src/food/<naam>.js` en meld ze aan in `models.js`.
3. Maak de aankleding in `client/src/world/themes/` en meld die aan in `client/src/world/festival.js`.

## Beeld en geluid

Alle 3D-modellen, geluiden en muziek zijn voor dit spel in code gemaakt. Lettertype: Inter (SIL Open Font License).
