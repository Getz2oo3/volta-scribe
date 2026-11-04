// Render the Shared Nib SVG for the isolated UX preview; production icon files stay separate.
const { app, BrowserWindow } = require('electron');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const root = resolve(__dirname, '..');
app.setPath('userData', join(root, '.local', 'proposal-icon-renderer'));
app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false, width: 256, height: 256, transparent: true, frame: false,
    webPreferences: { sandbox: true, contextIsolation: true, offscreen: true, backgroundThrottling: false } });
  try {
    const source = readFileSync(join(root, 'src/proposal/shared-nib.svg'), 'utf8');
    const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 96 96"><rect x="2" y="2" width="92" height="92" rx="21" fill="#171d20"/>${source.replace('viewBox="0 0 64 80"', 'x="19" y="11" width="58" height="74" viewBox="0 0 64 80"')}</svg>`;
    await window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<style>html,body{margin:0;background:transparent;overflow:hidden}</style>${tile}`));
    await new Promise(resolve => setTimeout(resolve, 1000));
    const image = await window.webContents.capturePage();
    const destination = join(root, 'desktop/assets/proposal');
    mkdirSync(destination, { recursive: true });
    writeFileSync(join(destination, 'shared-nib.svg'), tile);
    writeFileSync(join(destination, 'shared-nib.png'), image.toPNG());
    const sizes = [16, 24, 32, 48, 64, 128, 256];
    const images = sizes.map(size => image.resize({ width: size, height: size, quality: 'best' }).toPNG());
    const directory = Buffer.alloc(6 + sizes.length * 16);
    directory.writeUInt16LE(1, 2); directory.writeUInt16LE(sizes.length, 4);
    let offset = directory.length;
    images.forEach((png, index) => {
      const entry = 6 + index * 16, size = sizes[index] === 256 ? 0 : sizes[index];
      directory[entry] = size; directory[entry + 1] = size;
      directory.writeUInt16LE(1, entry + 4); directory.writeUInt16LE(32, entry + 6);
      directory.writeUInt32LE(png.length, entry + 8); directory.writeUInt32LE(offset, entry + 12);
      offset += png.length;
    });
    writeFileSync(join(destination, 'shared-nib.ico'), Buffer.concat([directory, ...images]));
    console.log('Shared Nib preview SVG, PNG and seven-size ICO rendered.');
    window.destroy(); app.exit(0);
  } catch (error) { console.error(error); window.destroy(); app.exit(1); }
});
