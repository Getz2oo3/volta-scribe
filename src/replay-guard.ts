/** Detect long verbatim replay during continuation, never during an intentional edit.
 * Whitespace is normalized; punctuation and case remain significant. Short quotations
 * are allowed. The UI retains received output in history and stops without deleting prose.
 */
export class ReplayGuard {
  private source:string;
  private tail='';
  private sinceCheck=0;
  constructor(manuscript:string) { this.source=' '+manuscript.trim().split(/\s+/u).join(' ')+' '; }
  push(chunk:string,final=false) {
    this.tail+=chunk;this.sinceCheck+=chunk.length;
    if(!final && this.sinceCheck<80)return false;
    this.sinceCheck=0;
    const complete=final||/\s$/u.test(this.tail),words=this.tail.trim().split(/\s+/u);
    if(!complete)words.pop();
    for(let end=96;end<=words.length;end++) {
      const span=words.slice(end-96,end).join(' ');
      if(span.length>=400&&this.source.includes(' '+span+' '))return true;
    }
    // Keep overlap and the unfinished word across arbitrary SSE chunk boundaries.
    this.tail=this.tail.trimStart().split(/\s+/u).slice(-110).join(' ')+(complete?' ':'');
    return false;
  }
}
