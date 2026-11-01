// Count synthetic text through the shipped service in Electron's utility process.
// Never loads a model, generates prose, or opens the user's profile.
const {app,utilityProcess}=require('electron');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
let child,root,fixture;
const deadline=setTimeout(()=>{child?.kill();console.error('Tokenizer smoke check timed out.');app.exit(1);},30000);
app.whenReady().then(async()=>{
 try {
  root=await fs.mkdtemp(path.join(os.tmpdir(),'srp-tokenizer-'));
  const mocked=process.env.SRP_TOKEN_FIXTURE==='1',calls=[];let model,baseUrl;
  if(mocked){
   const {WebSocketServer}=require('ws');fixture=new WebSocketServer({host:'127.0.0.1',port:0});await new Promise(r=>fixture.once('listening',r));baseUrl=`http://127.0.0.1:${fixture.address().port}/v1`;model={key:'tokenizer-fixture'};
   fixture.on('connection',socket=>socket.on('message',bytes=>{
    const message=JSON.parse(bytes.toString());if(message.authVersion){socket.send(JSON.stringify({success:true}));return;}
    assert.equal(message.type,'rpcCall');calls.push(message.endpoint);
    let result;
    if(message.endpoint==='applyPromptTemplate'){assert.match(JSON.stringify(message.parameter.history),/brass lantern/);result={formatted:'Synthetic templated input'};}
    else {assert.equal(message.endpoint,'countTokens');assert.equal(message.parameter.inputString,'Synthetic templated input');result={tokenCount:321};}
    socket.send(JSON.stringify({type:'rpcResult',callId:message.callId,result}));
   }));
  }else{
   const catalog=await(await fetch('http://127.0.0.1:1234/api/v1/models',{signal:AbortSignal.timeout(5000)})).json();
   model=catalog.models.find(m=>m.type==='llm'&&m.loaded_instances?.length);
   assert.ok(model,'A model must already be loaded in LM Studio; the check never loads one.');
  }
  const token=crypto.randomBytes(32).toString('hex');
  child=utilityProcess.fork(process.env.SRP_TEST_SERVICE,[],{env:{...process.env,SRP_DESKTOP_DATA:root,SRP_DESKTOP_TOKEN:token,...(baseUrl?{SRP_LM_STUDIO_URL:baseUrl}:{})},stdio:'pipe'});
  child.stdout?.resume();child.stderr?.resume();
  const started=await new Promise((resolve,reject)=>{child.once('message',resolve);child.once('exit',()=>reject(Error('Service exited early.')));});
  assert.ok(started.ready,started.error);
  const response=await fetch(started.ready+'/api/count-tokens',{method:'POST',headers:{'Content-Type':'application/json','X-SRP-Request':'studio','X-SRP-Desktop-Token':token,'X-SRP-Provider':'lm-studio',Origin:'srp://studio'},body:JSON.stringify({model:model.key,system:'You are a cooperative fiction writer.',manuscript:'The keeper placed a brass lantern beside the closed archive. '.repeat(40)})});
  const counted=await response.json();assert.equal(counted.supported,true);assert.ok(Number.isSafeInteger(counted.tokens)&&counted.tokens>0);
  if(mocked){assert.equal(counted.tokens,321);assert.deepEqual(calls,['applyPromptTemplate','countTokens']);}
  const result={service:process.env.SRP_TEST_SERVICE,fixture:mocked,model:model.key,tokens:counted.tokens,generationRequests:0,syntheticTextOnly:true};
  await fs.writeFile(path.resolve(__dirname,'../.local/tokenizer-fix-check.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
  const exited=new Promise(r=>child.once('exit',r));child.postMessage('shutdown');await exited;
  fixture?.close();await fs.rm(root,{recursive:true,force:true});clearTimeout(deadline);app.exit(0);
 }catch(error){console.error(error);child?.kill();clearTimeout(deadline);app.exit(1);}
});
