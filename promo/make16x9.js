// Derives promo/index-16x9.html (1920×1080) from promo/index.html (1080×1920).
const fs = require('fs');
const DIR = __dirname + '/';
let s = fs.readFileSync(DIR + 'index.html', 'utf8');
const R = (a, b) => { if (!s.includes(a)) throw new Error('missing: ' + a); s = s.split(a).join(b); };

// stage
R('width: 1080px; height: 1920px;', 'width: 1920px; height: 1080px;');
R('const W = 1080, H = 1920;', 'const W = 1920, H = 1080;');

// ---- phone: bigger (logical 844×390 ×1.6667 → 1406×650 screen) ----
R('.lphone { position: absolute; left: 20px; top: 700px; width: 1040px; height: 500px; background: #1d1d1f; border-radius: 86px; padding: 18px;',
  '.lphone { position: absolute; left: 232px; top: 310px; width: 1456px; height: 700px; background: #1d1d1f; border-radius: 120px; padding: 25px;');
R('border-radius: 70px; overflow: hidden; background: #f7fafc; }', 'border-radius: 98px; overflow: hidden; background: #f7fafc; }');
R('.island { position: absolute; left: 16px; top: 50%; width: 34px; height: 110px; margin-top: -55px;', '.island { position: absolute; left: 22px; top: 50%; width: 46px; height: 150px; margin-top: -75px;');
R('transform: scale(1.18957); color: #3c3c3c; }', 'transform: scale(1.66667); color: #3c3c3c; }');
R('width: 464px; height: 1004px; margin: -502px 0 0 -232px;', 'width: 650px; height: 1406px; margin: -703px 0 0 -325px;');
R('.rot .ic { font-size: 150px;', '.rot .ic { font-size: 210px;');
R('.rot .t1 { font-size: 46px;', '.rot .t1 { font-size: 64px;');
R('.rot .t2 { font-size: 32px;', '.rot .t2 { font-size: 45px;');
R('const PS = 1.18957, SCR_X = 38, SCR_Y = 718;', 'const PS = 1.66667, SCR_X = 257, SCR_Y = 335;');
R('const BTN = [540, 1144];', 'const BTN = [960, 933];');
R('const SEE_BTN = [540, 1069];', 'const SEE_BTN = [960, 827];');

// ---- scene A: globe left, paper card right ----
R("aTitle.style.top = '120px';", "aTitle.style.top = '40px';");
R("left:190px;top:300px;width:700px;height:760px;", "left:150px;top:160px;width:700px;height:760px;");
R('const bx = lerp(560, 1250, eInOut(rb)), by = 380 +', 'const bx = lerp(520, 2000, eInOut(rb)), by = 240 +');
R('* (1 - rb) + rb * 520;', '* (1 - rb) + rb * 600;');
R('.papercard { position: absolute; left: 190px; top: 1180px;', '.papercard { position: absolute; left: 1060px; top: 250px;');
R('let x = 190 + 26 + col * 131 + 34, y = 1180 + 20 + 84 + row * 100 + 28;', 'let x = 1060 + 26 + col * 131 + 34, y = 250 + 20 + 84 + row * 100 + 28;');
R("aCap.style.cssText += 'left:50%;top:1010px;font-size:48px;';", "aCap.style.cssText += 'left:50%;top:950px;font-size:48px;';");
R("['BINGO!!', 80, 1230, -6, 5.5],", "['BINGO!!', 1000, 300, -6, 5.5],");
R("['Eu gritei antes! 😤', 380, 1420, 4, 5.9],", "['Eu gritei antes! 😤', 1240, 500, 4, 5.9],");
R("['Era 47, não 37! 🤨', 120, 1610, -3, 6.3],", "['Era 47, não 37! 🤨', 1020, 700, -3, 6.3],");

// ---- scene B ----
R('const x0 = 200 + rnd(i) * 680, y0 = 1500 + rnd(i + 4) * 300;', 'const x0 = 300 + rnd(i) * 1320, y0 = 900 + rnd(i + 4) * 200;');
R('const yT = rnd(i + 5) < 0.5 ? 140 + rnd(i + 6) * 420 : 1240 + rnd(i + 6) * 520;', 'const yT = rnd(i + 5) < 0.5 ? 30 + rnd(i + 6) * 240 : 790 + rnd(i + 6) * 220;');
R("'<h1>E se o bingo<br>evoluísse? 🤔</h1>'); bQ.style.top = '760px';", "'<h1>E se o bingo evoluísse? 🤔</h1>'); bQ.style.top = '470px';");
R("bLogo.style.cssText += 'left:0;right:0;top:730px;';", "bLogo.style.cssText += 'left:0;right:0;top:340px;';");

// ---- scenes C/D: one-line captions on top ----
R('<h1>Um celular vira<br>o globo 🎙️</h1>', '<h1>Um celular vira o globo 🎙️</h1>');
R("cCap.style.top = '70px';", "cCap.style.top = '36px';");
R('<h1>Cada um com a<br>sua cartela 🎟️</h1>', '<h1>Cada um com a sua cartela 🎟️</h1>');
R('<h1>Tocou em MARCAR,<br>tá marcado ✅</h1>', '<h1>Tocou em MARCAR, tá marcado ✅</h1>');
R('<h1>LINE, BINGO e<br>ranking na hora 🏆</h1>', '<h1>LINE, BINGO e ranking na hora 🏆</h1>');
R("[dCap1, dCap2, dCap3].forEach(c => c.style.top = '70px');", "[dCap1, dCap2, dCap3].forEach(c => c.style.top = '36px');");
R('const ty = (1 - eOut(P(t, 10.8, 11.5))) * 1300,', 'const ty = (1 - eOut(P(t, 10.8, 11.5))) * 1000,');
R('cP.ph.style.transform = `translateY(${ty}px) rotate(${ang}deg)`;', 'cP.ph.style.transform = `translateY(${ty - 40 * ang / 90}px) rotate(${ang}deg) scale(${lerp(1, 0.55, ang / 90)})`;');
R('dP.ph.style.transform = `translateY(${(1 - eOut(P(t, 18.6, 19.3))) * 1300}px)`;', 'dP.ph.style.transform = `translateY(${(1 - eOut(P(t, 18.6, 19.3))) * 1000}px)`;');

// finger path
R('[12.0, 900, 2050], [12.6, ...BTN, \'tap\'], [13.3, 860, 1400], [15.6, 860, 1400], [16.1, ...BTN, \'tap\'], [17.0, 900, 2050],',
  '[12.0, 1300, 1250], [12.6, ...BTN, \'tap\'], [13.3, 1250, 1070], [15.6, 1250, 1070], [16.1, ...BTN, \'tap\'], [17.0, 1300, 1250],');
R('[20.8, 900, 2050], [21.35, ...BTN, \'tap\'],', '[20.8, 1300, 1250], [21.35, ...BTN, \'tap\'],');
R('[26.15, ...BTN, \'tap\'], [26.7, 760, 1350],', '[26.15, ...BTN, \'tap\'], [26.7, 1150, 1070],');
R('[28.0, 760, 1350], [SEE_AT, ...SEE_BTN, \'tap\'], [29.3, 950, 2100],', '[28.0, 1150, 1070], [SEE_AT, ...SEE_BTN, \'tap\'], [29.3, 1350, 1250],');
R('const H0 = [600, BTN[1] + 50];', 'const H0 = [1040, BTN[1] + 50];');
R('let x = 900, y = 2100, o = 0;', 'let x = 1300, y = 1250, o = 0;');

// ---- scene F: steps left, link + brand right ----
R("fTitle.style.top = '170px';", "fTitle.style.top = '50px';");
R("s.style.top = (470 + i * 240) + 'px'; return s;", "s.style.top = (270 + i * 240) + 'px'; s.style.left = '100px'; s.style.right = 'auto'; s.style.width = '860px'; return s;");
R("url.style.cssText += 'top:1280px;", "url.style.cssText += 'left:1420px;top:400px;font-size:60px !important;");
R("tags.style.cssText += 'top:1490px;", "tags.style.cssText += 'left:1420px;top:600px;");
R("brand.style.cssText += 'left:0;right:0;top:1640px;';", "brand.style.cssText += 'left:960px;right:40px;top:720px;';");

// ---- scene G: QR left, text right ----
R("gTitle.style.top = '150px';", "gTitle.style.top = '230px'; gTitle.style.left = '1000px'; gTitle.style.right = '40px';");
R("qr.style.top = '470px';", "qr.style.top = '180px'; qr.style.left = '540px';");
R("gUrl.style.cssText += 'top:1300px;", "gUrl.style.cssText += 'left:1440px;top:520px;");
R("gBrand.style.cssText += 'left:0;right:0;top:1580px;';", "gBrand.style.cssText += 'left:1000px;right:40px;top:730px;';");

s = s.replace('<title>DaubCard — Promo</title>', '<title>DaubCard — Promo 16:9</title>');
fs.writeFileSync(DIR + 'index-16x9.html', s);
console.log('wrote index-16x9.html');
