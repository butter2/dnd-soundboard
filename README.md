# DM DJ Pult — DnD Soundboard (PWA)

Offline hudební DJ pult pro Dungeon Mastery, navržený pro Android tablet (na šířku i na výšku) i PC.

## Funkce
- **100% lokální audio a běh na pozadí:** Podpora MP3, OGG, M4A, WAV, FLAC, WebM uložených v `IndexedDB` prohlížeče + **Media Session API** pro ovládání z notifikační lišty Androidu.
- **Dva virtuální decky (Deck A / Deck B):** Plynulý **crossfade** (`Vyp / 2 s / 4 s / 6 s`), automatická smyčka (**loop**) zapnutá ve výchozím stavu a rychlé tlačítko **Ztišit (Fade out)**.
- **Profily a barevné sekce:** Přepínání oneshotů/balíčků v horní liště, barevně odlišené sekce (*Boj*, *Hospoda*, *Kouzelný hvozd*…), přepínač **Režim hry / Režim úprav**.
- **All-in-one balíček `.dmdj`:** Export a import celého profilu (včetně všech audio souborů bez rekomprese) jako jednoho souboru pro snadný přenos z PC do tabletu.
- **PWA:** Připravený Web App Manifest a Service Worker pro offline běh a přidání na plochu Android tabletu.

## Spuštění pro vývoj
```bash
npm install
npm run dev
```

## Produkční build
```bash
npm run build
npm run preview
```
Statický výstup ve složce `dist/` lze nasadit zdarma na GitHub Pages, Netlify nebo Cloudflare Pages (HTTPS je vyžadováno pro instalaci PWA na plochu Androidu).
