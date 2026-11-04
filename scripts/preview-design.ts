import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { workspaceProfile } from '../desktop/workspace.ts';
if (!workspaceProfile(process.cwd())) throw new Error('The design proposal requires an isolated workspace profile.');
const require = createRequire(import.meta.url);
const child = spawn(require('electron') as string, ['.'], { env: { ...process.env, SRP_DESKTOP_DEV: '', SRP_DESIGN_PROPOSAL: '1' }, stdio: 'inherit' });
child.on('exit', code => process.exit(code ?? 0));
process.on('SIGINT', () => child.kill());
