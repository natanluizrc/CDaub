# DaubCard — vídeo promo

Vídeo de ~65s (1920×1080, 30fps, com trilha), gerado de forma determinística a partir de HTML.
Fora do site: `promo/**` está no `ignore` do hosting, e `promo/out/` no `.gitignore`.

| Arquivo | O que é |
|---|---|
| `index.html` | Linha do tempo 16:9 (1920×1080). `window.renderAt(t)` desenha o quadro `t` (em segundos do vídeo final). |
| `timing.js` | Tempo de leitura: as cenas são escritas numa linha do tempo-fonte de 46s, e aqui ficam as pausas/câmeras lentas que esticam cada texto. Usado pelo `index.html` e pelo `audio.js`. |
| `audio.js` | Sintetiza trilha + efeitos (WAV). Efeitos usam os tempos-fonte (mapeados por `timing.js`); a música é montada direto no tempo final. |
| `render.js` | Captura os quadros com o Chrome (puppeteer-core) e codifica em H.264 com ffmpeg. |
| `og.html` | Arte de prévia de link (`../og-image.png`, 1200×630). |

Abrir `index.html` no navegador toca uma prévia em loop (`?t=12` começa no segundo 12 do vídeo final).

**Área segura:** todo texto/informação fica dentro de x 140–1780 e y 90–980. Só decoração (confete, feijões) pode chegar às bordas.

## Gerar o vídeo

Requer Node e o Google Chrome instalado (`C:\Program Files\Google\Chrome\Application\chrome.exe`).

```bash
cd promo
npm install
npm run audio
npm run video
```

Depois, junte vídeo + áudio (o caminho do ffmpeg instalado sai de `node -p "require('ffmpeg-static')"`, ou use o ffmpeg do sistema):

```bash
ffmpeg -y -i out/video-16x9.mp4 -i out/promo.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/daubcard-promo-16x9.mp4
```

Para dar mais (ou menos) tempo de leitura, mexa só no `timing.js`. Ao mudar tempos de cena no `index.html`, ajuste também os efeitos correspondentes em `audio.js`.
