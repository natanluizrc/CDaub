// Usage:
//   node render.js stills <html> <outDir> t1 t2 ...   → PNG per time
//   node render.js video  <html> <out.mp4> [fps]      → MP4 (H.264, 1080x1920)
const puppeteer = require('puppeteer-core');
const ffmpeg = require('ffmpeg-static');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const [mode, html, out, ...rest] = process.argv.slice(2);

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto('file:///' + path.resolve(html).replace(/\\/g, '/') + '?render=1', { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  const size = await page.evaluate(() => { const s = document.getElementById('stage'); return { width: s.offsetWidth, height: s.offsetHeight }; });
  await page.setViewport({ ...size, deviceScaleFactor: 1 });
  // twemoji-free: emoji come from the system font; warm them up
  await page.evaluate(() => window.renderAt(30));

  if (mode === 'stills') {
    fs.mkdirSync(out, { recursive: true });
    for (const t of rest.map(Number)) {
      await page.evaluate(t => window.renderAt(t), t);
      await page.screenshot({ path: path.join(out, `t${String(t).replace('.', '_')}.png`) });
    }
  } else {
    const fps = Number(rest[0] || 30);
    const duration = await page.evaluate(() => window.DURATION);
    const frames = Math.round(duration * fps);
    const ff = spawn(ffmpeg, ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = ''; ff.stderr.on('data', d => err = (err + d).slice(-2000));
    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      await page.evaluate(t => window.renderAt(t), i / fps);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 150 === 0) console.log(`frame ${i}/${frames} (${Math.round((Date.now() - t0) / 1000)}s)`);
    }
    ff.stdin.end();
    const code = await new Promise(r => ff.on('close', r));
    if (code !== 0) { console.error(err); process.exitCode = 1; } else console.log('wrote', out);
  }
  await browser.close();
})();
