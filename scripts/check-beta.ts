import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root=process.cwd(),runner=join(root,'.local','beta-runner');
await mkdir(runner,{recursive:true});
await writeFile(join(runner,'package.json'),JSON.stringify({name:'voltascribe-beta-check',version:JSON.parse(await readFile(join(root,'package.json'),'utf8')).version,main:join(root,'scripts','check-beta.cjs')}));
// Only the test copy uses offscreen rendering; the packaged shell stays unchanged.
const main=await readFile(join(root,'desktop-dist','main.cjs'),'utf8');
if(!main.includes('webPreferences: { preload:'))throw new Error('Desktop window configuration changed; update the test harness.');
await writeFile(join(root,'desktop-dist','beta-check.cjs'),main.replace('webPreferences: { preload:','webPreferences: { offscreen: true, preload:'));
const electron=join(root,'node_modules','electron','dist','electron.exe');
execFileSync(electron,[runner],{stdio:'inherit',windowsHide:true});
const result=JSON.parse(await readFile(join(root,'.local','beta-evidence','result.json'),'utf8'));
execFileSync(electron,[runner,'--restore',result.profile],{stdio:'inherit',windowsHide:true});
