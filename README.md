# Murertimer

Ligger på https://schmidtdk73.github.io/murer-timer/ (GitHub Pages, fra `main`).

Webapp (PWA) til murer Jesper Svenstrup: skriv, hvor mange timer der er brugt hos en kunde. Ren HTML/CSS/JS uden byggetrin.

- **GPS:** appen finder stedet, når den er åben, og foreslår den kunde, der er skrevet timer på samme sted før (inden for ca. 150 m). Den følger ikke med i baggrunden.
- **"Jeg er hos kunden nu":** kun med flueben gemmes stedet på kunden. Det slås selv fra ved en anden dag, eller når kundens kendte sted er langt væk, så hjemmet ikke bliver kundens adresse.
- **Adresse:** slås op hos OpenStreetMap (Nominatim), som får stedet, men ikke kunde eller timer. Uden net virker alt andet stadig.
- **Design:** store knapper til brug på byggepladsen. Hver time vises som en mursten (`visTimer` i `app.js`), 8 i hvert skifte. Hurtigvalg af 4, 6, 7,5 og 8 timer samt i dag og i går. Gem-knappen bliver nederst på skærmen, mens man udfylder.
- **Baggrund:** `baggrund.jpg` ligger fast bag siden (`body::before` i `styles.css`), og felterne står på næsten tætte plader ovenpå. Billedet er offentligt, og skjulte oplysninger som sted og tidspunkt er fjernet; gør det samme, hvis det skiftes ud.
- **Timer:** ligger kun på telefonen (`localStorage`, `murertimer-v1`). "Send kopi" laver en fil til Excel, som også kan hentes ind igen.
- Kræver https (ellers giver telefonen ikke lov til GPS). Læg den på hjemmeskærmen, **før** der skrives timer: på iPhone har Safari og hjemmeskærmen hver sit lager.
- Hæv `VERSION` i `sw.js`, når filer ændres. Læg aldrig timer eller kundenavne i repoet.

Prøv lokalt: `python3 -m http.server 8791`, og åbn http://localhost:8791.
