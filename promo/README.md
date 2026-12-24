# DaubCard — vídeo promo

Vídeo de 46s (1920×1080, 30fps, com trilha), gerado de forma determinística a partir de HTML.
Fora do site: `promo/**` está no `ignore` do hosting, e `promo/out/` no `.gitignore`.

| Arquivo | O que é |
|---|---|
| `index.html` | Linha do tempo **vertical** (1080×1920). `window.renderAt(t)` desenha o quadro `t`. É a fonte principal: edite aqui. |
| `make16x9.js` | Gera `index-16x9.html` (1920×1080) a partir do `index.html`, trocando só o layout. |
| `index-16x9.html` | Gerado. Não edite à mão (rode `npm run build:16x9`). |
| `audio.js` | Sintetiza trilha + efeitos (WAV), sincronizados com os tempos da linha do tempo. |
| `render.js` | Captura os quadros com o Chrome (puppeteer-core) e codifica em H.264 com ffmpeg. |

Abrir `index.html` ou `index-16x9.html` no navegador toca uma prévia em loop (`?t=12` começa no segundo 12).

## Gerar o vídeo

Requer Node e o Google Chrome instalado (`C:\Program Files\Google\Chrome\Application\chrome.exe`).

```bash
cd promo
npm install
npm run build:16x9
npm run audio
npm run video
```

Depois, junte vídeo + áudio (o caminho do ffmpeg instalado sai de `node -p "require('ffmpeg-static')"`, ou use o ffmpeg do sistema):

```bash
ffmpeg -y -i out/video-16x9.mp4 -i out/promo.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/daubcard-promo-16x9.mp4
```

Ao mudar tempos de cena no `index.html`, ajuste também os efeitos correspondentes em `audio.js`.
