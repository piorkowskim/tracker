# Godziny pracy

PWA do mierzenia czasu w pracy. Dane trzymane lokalnie w telefonie (localStorage).

## Lokalnie

    python3 -m http.server 8000

## Instalacja na iPhonie

1. Wrzuć folder na hosting z HTTPS (GitHub Pages / Netlify / Cloudflare Pages).
2. Otwórz adres w Safari → Udostępnij → „Dodaj do ekranu początkowego”.

Dane są przypisane do adresu strony — przed zmianą hostingu zrób „Kopia zapasowa”
i przywróć ją pod nowym adresem.

## Aktualizacja

Po zmianie plików podbij `CACHE` w `sw.js` (np. `maliduzi-v2`).
