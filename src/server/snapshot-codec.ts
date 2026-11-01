import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { StorySnapshot } from '../story.ts';

const prefix = 'srp-packed-1:';
export const MAX_SNAPSHOT_BYTES = 32 * 1024 * 1024;
const paths = ['references','generations','discoveryScans','memory','editor.doc.content','editor.versions','editor.anchors','editor.rangeRevisions','editor.occurrences'];
export const digest = (text:string) => createHash('sha256').update(text).digest('hex');
export const compress = (text:string) => gzipSync(text).toString('base64');
export function decompress(value:string, limit=MAX_SNAPSHOT_BYTES) {
  if(typeof value!=='string'||value.length>limit*2||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw new Error('Invalid compressed story data.');
  return gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:limit}).toString('utf8');
}
function parent(root:any,path:string) { const keys=path.split('.'),last=keys.pop()!;return {object:keys.reduce((v,k)=>v[k],root),last}; }
/** Immutable array entries are shared across revisions; the small manifest is compressed too. */
export function packSnapshot(snapshot:StorySnapshot,put:(hash:string,json:string)=>void) {
  const header:any={...snapshot,editor:{...snapshot.editor,doc:{...snapshot.editor.doc}}},lists:Record<string,string[]>={};
  for(const path of paths) {
    const {object,last}=parent(header,path),entries=object[last];
    if(entries===undefined)continue;
    lists[path]=entries.map((entry:any)=>{const json=JSON.stringify(entry),hash=digest(json);put(hash,json);return hash;});
    delete object[last];
  }
  return prefix+compress(JSON.stringify({header,lists}));
}
export function snapshotHashes(payload:string):string[] {
  if(!payload.startsWith(prefix))return [];
  const manifest=JSON.parse(decompress(payload.slice(prefix.length)));
  if(!manifest.header||!manifest.lists||Object.keys(manifest.lists).some(k=>!paths.includes(k)))throw new Error('Invalid story manifest.');
  const hashes=Object.values(manifest.lists).flat();
  if(hashes.length>200000||hashes.some(h=>typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h)))throw new Error('Invalid story references.');
  for(const list of Object.values(manifest.lists))if(!Array.isArray(list))throw new Error('Invalid story references.');
  return hashes as string[];
}
export function unpackSnapshot(payload:string,get:(hash:string)=>string):StorySnapshot {
  if(typeof payload!=='string')throw new Error('Invalid story payload.');
  if(!payload.startsWith(prefix))return JSON.parse(payload); // Legacy database / backup.
  snapshotHashes(payload);
  const {header,lists}=JSON.parse(decompress(payload.slice(prefix.length)));
  let size=Buffer.byteLength(JSON.stringify(header));
  for(const [path,hashes]of Object.entries(lists)) {
    const {object,last}=parent(header,path);
    object[last]=(hashes as string[]).map(hash=>{const json=get(hash);size+=Buffer.byteLength(json)+1;if(size>MAX_SNAPSHOT_BYTES)throw new Error('Expanded story exceeds the size limit.');if(digest(json)!==hash)throw new Error('Story data failed its integrity check.');return JSON.parse(json);});
  }
  return header;
}
