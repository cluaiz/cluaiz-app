const {test}=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');
const errors=load('src/api/client/errors.ts',{});

test('scoped SSE forwards only its credential and never retries busy or reads owner config',async()=>{
 let fetches=0,configs=0,retries=0;
 const {streamSse}=load('src/api/client/sse.ts',{
  './errors':errors,'./http':{http:{getBaseUrl:()=> 'http://fixture.invalid',getToken:()=> 'owner-test'}},
  './transport':{engineFetch:async(url,init,token)=>{
   fetches++;assert.equal(token,'extension-test');assert.equal(init.headers.Authorization,'Bearer extension-test');
   return new Response(JSON.stringify({error:{code:'busy'}}),{status:429,headers:{'Retry-After':'7'}});
  }},'./cep':{callCep:async()=>{configs++;throw Error('Owner config forbidden');}},
 },{Response,TextDecoder});
 await assert.rejects(streamSse('/v1/chat/completions',{}, {authToken:'extension-test',onBusyRetry:()=>{retries++;}}),error=>error.status===429&&error.retryAfterSeconds===7);
 assert.equal(fetches,1);assert.equal(configs,0);assert.equal(retries,0);
 await assert.rejects(streamSse('/v1/chat/completions',{}, {authToken:''}),/Invalid scoped/);
 assert.equal(fetches,1);
});

test('scoped speech admission returns busy once instead of starting a retry loop',async()=>{
 let calls=0;
 const {requestSpeech}=load('src/api/engine/audio/speechRequest.ts',{
  '../../client/transport':{engineFetch:async(url,init,token)=>{calls++;assert.equal(token,'extension-test');return new Response(JSON.stringify({error:{type:'speech_busy'}}),{status:429,headers:{'Retry-After':'7'}});}},
 },{Response});
 assert.equal((await requestSpeech('http://fixture.invalid',{},'extension-test')).status,429);
 assert.equal(calls,1);
});

test('speech and transcription adapters forward the explicit token through native transport',async()=>{
 const calls=[];
 const response=()=>new Response(JSON.stringify({text:'transcribed'}),{headers:{'content-type':'application/json'}});
 const {audioApi}=load('src/api/engine/audio/audio.api.ts',{
  '../../client':{client:{getBaseUrl:()=> 'http://fixture.invalid',getToken:()=> 'owner-test'}},
  '../../client/errors':errors,
  '../../client/transport':{engineFetch:async(url,init,token)=>{calls.push({init,token});return response();}},
  './audio.endpoints':{AUDIO_ENDPOINTS:{SPEECH:'/speech',TRANSCRIPTIONS:'/transcribe'}},
  '../../../utils/mimeSniffer':{base64ToBlob:()=>new Blob(),sniffMimeType:()=> 'audio/wav'},
  './speechRequest':{requestSpeech:async(url,init,token)=>{calls.push({init,token});return init.headers.Accept==='text/event-stream'
   ? new Response('data: {"status":"done","result":{"output":{"audio_data":"YQ=="}}}\n')
   : new Response(new Blob(['audio']),{headers:{'content-type':'audio/wav'}});}},
  './audioCatalog':{},
  './speechPayload':load('src/api/engine/audio/speechPayload.ts',{}),
 },{Response,FormData,TextDecoder});
 await audioApi.speech({input:'text',response_format:'wav'},undefined,'extension-test');
 assert.equal('response_format' in JSON.parse(calls[0].init.body),false);
 await assert.rejects(audioApi.speech({input:'text',response_format:'mp3'},undefined,'extension-test'),/produces WAV/);
 await audioApi.transcriptions({file:'data:audio/wav;base64,AA=='},undefined,'extension-test');
 assert.equal(calls.length,2);
 for(const call of calls){assert.equal(call.token,'extension-test');assert.equal(call.init.headers.Authorization,'Bearer extension-test');}
 await audioApi.speechStream({input:'text',response_format:'wav'},()=>{});
 const streamed=JSON.parse(calls.at(-1).init.body);
 assert.equal(streamed.stream,true);assert.equal('response_format' in streamed,false);
 await assert.rejects(audioApi.speechStream({input:'text',response_format:'mp3'},()=>{}),/produces WAV/);
 assert.equal(calls.length,3);
});
