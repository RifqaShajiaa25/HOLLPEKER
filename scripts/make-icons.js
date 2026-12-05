// Generates all app icons from the original WebDrop artwork.
// Needs Playwright (for PNG rendering) and ImageMagick `convert` (for the Windows .ico).
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const M = require('../web/js/mascot.js');
const root = path.join(__dirname, '..');

function iconSvg({ maskable = false, bg = true } = {}) {
  const hero = M.svg('vantage').replace('<svg ', '<svg x="X" y="Y" width="W" height="H" ');
  const web = `<g fill="none" stroke="#5aa9ff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round" transform="translate(256 300)">
    <path d="M0 0L0 -230M0 0L163 -163M0 0L230 0M0 0L163 163M0 0L0 230M0 0L-163 163M0 0L-230 0M0 0L-163 -163"/>
    <path d="M0 -80Q37 -46 57 -57Q46 -37 80 0Q46 37 57 57Q37 46 0 80Q-37 46 -57 57Q-46 37 -80 0Q-46 -37 -57 -57Q-37 -46 0 -80Z"/>
    <path d="M0 -160Q74 -92 113 -113Q92 -74 160 0Q92 74 113 113Q74 92 0 160Q-74 92 -113 113Q-92 74 -160 0Q-92 -74 -113 -113Q-74 -92 0 -160Z"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="bgg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14204a"/><stop offset="1" stop-color="#05070f"/></linearGradient>
  <radialGradient id="gl" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#2f6bff" stop-opacity=".45"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient></defs>
  ${bg ? `<rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="url(#bgg)"/><rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="url(#gl)"/>` : ''}
  ${bg ? web : ''}
  ${(() => { const h = maskable ? 330 : 430, w = h * 246 / 440; return hero.replace('X', 256 - w / 2).replace('Y', 0).replace('W', w).replace('H', h); })()}
</svg>`;
}

(async () => {
  const { chromium } = require('playwright');
  fs.writeFileSync(path.join(root, 'web/icons/icon.svg'), iconSvg());
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (svg, size, out, transparent = false) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
    await page.screenshot({ path: path.join(root, out), omitBackground: transparent });
  };
  await render(iconSvg(), 192, 'web/icons/icon-192.png', true);
  await render(iconSvg(), 512, 'web/icons/icon-512.png', true);
  await render(iconSvg({ maskable: true }), 512, 'web/icons/maskable-512.png');
  await render(iconSvg(), 1024, 'build/icon.png', true);
  await render(iconSvg({ bg: false }), 64, 'build/tray.png', true);
  await browser.close();
  execSync(`convert ${path.join(root, 'build/icon.png')} -define icon:auto-resize=256,128,64,48,32,16 ${path.join(root, 'build/icon.ico')}`);
  console.log('icons written');
})();
