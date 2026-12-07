const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');
const {webcrypto}=require('node:crypto');

function services(desktop=true, approved=true) {
 const calls=[];let scopeCalls=0,changed;
 const api=load('src/extensions/scopedServices.ts',{
  '../api/engine/models/models.api':{modelsApi:{getInstalled:async(signal,options)=>{calls.push(['models',options]);return {};}}},
  '../api/engine/chat/chat.api':{chatApi:{createCompletion:async(payload,signal,timeout,options)=>{calls.push(['generate',options]);return {};}}},
  '../api/engine/audio/audio.api':{audioApi:{speech:async(payload,signal,token)=>{calls.push(['speech',token]);return new Blob();},transcriptions:async(payload,signal,token)=>{calls.push(['transcribe',token]);return {};}}},
  '../api/client/cep':{callCep:async(method,params,options)=>{calls.push([method,options]);return {};}},
  '../api/client/ipc':{isTauri:()=>desktop},
  '../store/engine/useConnectionStore':{useConnectionStore:{subscribe:listener=>{changed=listener;return()=>{};}}},
  './engineConnection':{extensionEngineScope:()=>async(action,signal)=>{scopeCalls++;if(!approved)throw Error('No approved key');return action({authToken:'extension-test',signal});}},
  './requests':{extensionTextPayload:request=>request,streamExtensionChat:async(payload,listener,signal,options)=>{calls.push(['stream',options]);}},
  './scopedChat':{createScopedChat:(identity,backend)=>backend},
 },{DOMException});
 return {api:api.scopedExtensionServices({id:'test.scoped',engine:{groups:['chat'],scopes:['exec']}}),calls,scopeCalls:()=>scopeCalls};
}

test('every guest Engine helper uses a dedicated credential scope',async()=>{
 const f=services(),signal=new AbortController().signal;
 await f.api.listModels(signal);await f.api.generate({},signal);await f.api.stream({},()=>{},signal);
 await f.api.speak({},signal);await f.api.transcribe({},signal);await f.api.call('tools.list',{},signal);
 const chat=f.api.chat({id:'test.scoped'});await chat.call('sessions.list',{},signal);await chat.stream({},()=>{},signal);
 assert.equal(f.scopeCalls(),8);
 for(const [name,value]of f.calls)assert.equal(typeof value==='string'?value:value.authToken,'extension-test',name);
});

test('missing keys and browser hosts cannot reach any shared provider',async()=>{
 for(const f of [services(true,false),services(false)]){
  const signal=new AbortController().signal;
  for(const action of [()=>f.api.listModels(signal),()=>f.api.generate({},signal),()=>f.api.stream({},()=>{},signal),()=>f.api.speak({},signal),()=>f.api.transcribe({},signal),()=>f.api.call('tools.list',{},signal),()=>f.api.chat({id:'test.scoped'}).call('sessions.list',{},signal)])await assert.rejects(action());
  assert.equal(f.calls.length,0);
 }
 assert.deepEqual(Array.from(services(false).api.capabilities),['storage.read','storage.write']);
});

test('scoped saved chats use Engine ownership and refuse a different extension',async()=>{
 const calls=[],rows=new Map();let next=0;
 const {createScopedChat}=load('src/extensions/scopedChat.ts',{
  './requests':{extensionTextPayload:r=>({model:r.model})},
  '../features/chat/utils/chatRequest':{buildChatHistory:messages=>messages.map(m=>({role:m.sender,content:m.text}))},
  './jobs':{MAX_EXTENSION_JOB_HISTORY:128},'./storage':{EXTENSION_STATE_LIMIT_BYTES:1024*1024},
 },{crypto:webcrypto,DOMException,TextEncoder,structuredClone});
 const backend={call:async(method,params)=>{
  calls.push({method,params});
  if(method==='sessions.create'){const row={id:'session-'+(++next),messages:[]};rows.set(row.id,row);return row;}
  const row=rows.get(params.session_id);if(!row)throw Error('No session');
  if(method==='sessions.set_header'){row.app=params.app;return row;}
  if(method==='sessions.header')return row;
  if(method==='sessions.messages')return {messages:row.messages};
  if(method==='sessions.put_messages'){row.messages.push(...params.messages);return {written:params.messages.length};}
  throw Error('Unknown fixture method');
 },stream:async(payload,listener)=>listener({type:'text',text:'answer'})};
 const first=createScopedChat({id:'test.first'},backend),second=createScopedChat({id:'test.second'},backend),signal=new AbortController().signal;
 const handle=await first.create({},signal);
 await assert.rejects(second.open(handle.id,signal),/unavailable/);
 await assert.rejects(first.read({id:handle.id},signal),/not issued/);
 await first.send(handle,{model:'fixture',input:'question'},()=>{},signal);
 assert.equal((await first.read(handle,signal)).messages.at(-1).text,'answer');
 const before=calls.length,privateHandle=await first.create({incognito:true},signal);
 await first.send(privateHandle,{model:'fixture',input:'private'},()=>{},signal);
 assert.equal(calls.length,before,'private chat must not write Engine history');
 first.dispose();await assert.rejects(first.read(handle,signal));
});
