import type { ContextReport } from './retrieval.ts';

/** Expanded candidates are never submitted before a provider-tokenizer check.
 * If counting is unavailable, rebuild using the conservative byte bound.
 */
export async function fitMeasuredContext<T extends {report:ContextReport}>(build:(scale:number)=>T,count:(candidate:T)=>Promise<number|undefined>,signal:AbortSignal):Promise<T> {
  let scale=3,unavailable=false;
  for(let attempt=0;attempt<3;attempt++) {
    signal.throwIfAborted();
    let candidate:T;
    try{candidate=build(scale);}catch {if(scale===1)throw new Error('The selection or directions exceed the available context.');scale=1;continue;}
    const tokens=await count(candidate);signal.throwIfAborted();
    if(tokens===undefined||!Number.isSafeInteger(tokens)||tokens<1){unavailable=true;break;}
    const budgeted=Math.ceil(tokens*1.05)+256,limit=candidate.report.capacity-candidate.report.reserve;
    if(budgeted<=limit) {
      candidate.report.inputUpperBound=budgeted;candidate.report.inputTokens=tokens;
      candidate.report.budgetMethod='provider-tokenizer';
      return candidate;
    }
    scale=Math.max(.25,scale*(limit-256)/Math.max(1,tokens)*.85);
  }
  if(!unavailable)throw new Error('The model tokenizer could not fit this request within the configured context. Shorten the selection or directions, or check the loaded model capacity.');
  const fallback=build(1);fallback.report.budgetMethod='utf8-fallback';return fallback;
}
