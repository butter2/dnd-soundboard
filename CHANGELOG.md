# Changelog — DM Soundboard

Všechny významné změny v projektu jsou zaznamenány v tomto souboru.
Formát vychází ze standardu [Keep a Changelog](https://keepachangelog.com/cs/1.1.0/) a projekt používá [Sémantické verzování](https://semver.org/).

## [1.1.0] - 2026-12-06

### Přidáno
- **Podsekce uvnitř sekcí (Scéna → Podsekce):**
  - Možnost přidávat do libovolné sekce podsekce (např. *Intro*, *Ambience*, *Boj*) se zděděnou nebo vlastní akcentní barvou a samostatným nastavením **Smyčky skupiny** a **Náhodného pořadí**.
  - Tlačítko `▶` + tag smyčky v hlavičce každé sekce i podsekce: u hlavní sekce s podsekcemi spouští sekvenční přehrávání celé scény (podsekce bez smyčky plynule přejde na další podsekci; podsekce se smyčkou zůstane hrát dokola), zatímco kliknutí na konkrétní skladbu zůstává v rámci její přímé sekce/podsekce.
  - Plná podpora Drag & Drop skladeb mezi sekcemi i podsekcemi, vyhledávání i ukládání do `.dmdj` balíčků (zpětně kompatibilní s `v1.0.0`).
- **Ovládání přehrávače:** ikona nastavení zvuku ve spodní liště změněna na posuvníky / ekvalizér (`SlidersHorizontal`) pro jasné odlišení od nastavení aplikace.

### Opraveno
- **Klávesnice na tabletu při úpravě sekcí:** Dialog *Upravit sekci / podsekci* už automaticky nevyvolává virtuální klávesnici, dokud uživatel sám neklepne do pole názvu (při zakládání nové sekce zůstává fokus zapnutý).
- **Zavírání dialogů při výběru textu:** Označení textu myší s uvolněním mimo okno už omylem nezavře otevřený dialog.

## [1.0.0] - 2026-12-06

První plnohodnotná verze offline hudebního soundboardu pro Dungeon Mastery (PWA pro Android tablet i PC).

### Přidáno
- **Audio engine se dvěma decky (Deck A / Deck B):**
  - Plynulé přechody (**Přechod / Fade**) pro start, pauzu se zachováním pozice i přepínání mezi skladbami (`2 s`, `4 s`, `6 s` nebo vypnuto).
  - Nativní `<audio>` přehrávání pro 100% běh na pozadí na Android tabletu + integrace **Media Session API** (ovládání z notifikační lišty).
  - Podpora lokálních formátů MP3, OGG, M4A, WAV, FLAC, WebM i MP4 (s automatickou detekcí video stopy v `.mp4` a varovným upozorněním).
  - Vyrovnání hlasitosti pro jednotlivé skladby (`10 % – 100 %`) v *Režimu úprav*.
- **Organizace a přehrávání:**
  - Profily / balíčky v horní liště s možností vytvoření, přejmenování i smazání včetně posledního profilu (uvítací obrazovka *Welcome screen*).
  - Barevně odlišené sbalitelné sekce (výběr barevnými tečkami) s nastavením **režimu přehrávání na úrovni sekce**: *Smyčka skladby*, *Playlist*, *Náhodně* a *Jednou*.
  - Rychlé spuštění playlistu / náhodného přehrávání přímo z hlavičky sekce.
  - Přepínač **Režim hry / Režim úprav** (v režimu hry skryté úpravy i import/export; v režimu úprav skrytá spodní lišta a rychlý náhled bez fade).
  - **Drag & Drop** přesouvání skladeb myší na PC i prstem na tabletu (v rámci sekce i mezi sekcemi).
  - Rychlé vyhledávání skladeb a sekcí bez ohledu na diakritiku (v obou režimech).
- **Přehrávač (spodní lišta):**
  - Třízónové rozložení s časovou osou, chytrým tlačítkem Zpět (`⏮`), Play/Pause, Další (`⏭`), vertikálním popupem hlasitosti a vysouvacím nastavením (`⚙`) pro Přechod a režim přehrávání.
- **All-in-one přenositelnost (`.dmdj`):**
  - Export a import celého profilu jako jediného `.dmdj` souboru (ZIP bez rekomprese s `manifest.json` a složkou `audio/`).
  - Validace `.dmdj` souborů při importu a nativní dialog *Uložit jako* (`showSaveFilePicker`) na podporovaných prohlížečích.
- **Nastavení, vzhled a PWA:**
  - Okno **Nastavení** (`⚙`) s přepínačem motivu (**Tmavý / Světlý / Systém**), přepínačem **Nezhasínat displej (Wake Lock)**, přehledem lokálního úložiště a verzí aplikace.
  - Ukazatel počtu skladeb a velikosti aktivního profilu v *Režimu úprav*.
  - Zákaz kontextového menu a nechtěného označování textu při podržení prstu na tabletu.
  - Kompletní PWA (Web App Manifest + Workbox Service Worker) pro offline provoz a automatický deploy na GitHub Pages.
