# Rozpiska — plan treningowy dla podopiecznego

Trener układa treningi w kalendarzu tygodnia (siła, bieganie, cardio, treningi mieszane) i wysyła podopiecznemu link.
Podopieczny odhacza treningi i przy każdym ćwiczeniu wpisuje serie: ciężar i liczbę powtórzeń, a do tego RPE i notatkę.
Trener od razu to widzi, razem z wykresami postępów (ciężar w ćwiczeniu, kilometry w tygodniu, regularność, tonaż).

W aplikacji jest też interaktywny przewodnik (przycisk „?”) oraz zakładka „Wiedza”: zasady treningu, mity i technika ćwiczeń, ze źródłami.

## Pliki
- `index.html` — cała aplikacja (bez budowania)
- `netlify/functions/api.mjs` — zapis planów i wpisów (Netlify Functions + Netlify Blobs)
- `netlify.toml`, `package.json` — konfiguracja Netlify

## Wdrożenie
Netlify → Add new project → Import an existing project → GitHub → to repozytorium.
Pola budowania zostaw puste i kliknij Deploy. Netlify Blobs nie wymaga żadnej konfiguracji.

## Linki
- link podopiecznego: `https://twoja-strona.netlify.app/?p=ID` (widzi plan i wpisuje wyniki, nie może zmieniać planu)
- link trenera: `...?p=ID#k=KLUCZ` (pełna edycja; nie udostępniaj go)

Bez serwera (np. po otwarciu samego pliku) aplikacja działa lokalnie i zapisuje plany w przeglądarce.
