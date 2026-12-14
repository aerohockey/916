# 9:16 — Story Grid

Minimalist Swiss-grid PWA for composing 1080×1920 Instagram Stories with deterministic canvas typography, Instagram safe-zone guides, focal pinch/pan zoom, and lossless PNG export (full story or transparent text-only overlay). Works offline and deploys directly to GitHub Pages with relative `./` paths.

## Свой шрифт

1. Положите файл шрифта (`custom.woff2` или `custom.ttf`) в папку `fonts/`.
2. Откройте `styles/fonts.css` и раскомментируйте блок `@font-face` для `'CustomStory'` (при необходимости обновите имя файла в `url(...)`).
3. Сохраните изменения — приложение автоматически подхватит шрифт и применит его на canvas.
