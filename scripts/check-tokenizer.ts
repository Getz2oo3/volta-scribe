import { mkdir,writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { execFileSync } from 'node:child_process';
const root=resolve(import.meta.dirname,'..'),runner=join(root,'.local','tokenizer-runner');
await mkdir(runner,{recursive:true});await writeFile(join(runner,'package.json'),JSON.stringify({name:'srp-tokenizer-check',main:join(root,'scripts','check-tokenizer.cjs')}));
execFileSync(join(root,'node_modules','electron','dist','electron.exe'),[runner],{stdio:'inherit',windowsHide:true,env:{...process.env,SRP_TOKEN_FIXTURE:process.argv.includes('--live')?'0':'1',SRP_TEST_SERVICE:resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))??'desktop-dist/service.mjs')}});
