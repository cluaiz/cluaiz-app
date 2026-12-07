const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {load}=require('./cepHarness.cjs');

function fixture() {
  let token='owner-fixture', endpoint='http://127.0.0.1:8011', required=true;
  const saved=new Map(), calls=[];
  const api=load('src/extensions/engineConnection.ts',{
    '../api/client/client':{client:{getProtocol:()=> 'http',getBaseUrl:()=>endpoint,getToken:()=>token}},
    '../api/client/cep':{callCep:async(method,params,options)=>{
      calls.push({method,params,options});
      if(method==='config.get')return {engine:{api_auth:{required}}};
      if(method==='tokens.create')return {name:params.name,token:'extension-fixture'};
      if(method==='tokens.revoke')return {};
      return {method,params};
    }},
    '../api/client/ipc':{isTauri:()=>true,ipc:{invoke:async(command,args)=>{
      const id=args.id;
      const existing=saved.get(id);
      if(existing && existing.connection!==args.connection)throw Error('Reconnect the original Engine');
      if(command==='extension_engine_credential_read')return existing?.value??null;
      if(command==='extension_engine_credential_save'){saved.set(id,{connection:args.connection,value:args.value});return;}
      if(command==='extension_engine_credential_remove'){saved.delete(id);return;}
      throw Error('Unexpected command');
    }}},
    './packages/admission':{documentBytes:value=>Buffer.from(value),sha256:async bytes=>createHash('sha256').update(bytes).digest('hex')},
  },{URL,DOMException});
  const contract={id:'fixture.notes',engine:{groups:['tools'],scopes:['read'],rate_limits:[{max_requests:30,window_seconds:60}]}};
  return {api,calls,saved,contract,owner:value=>{token=value;},endpoint:value=>{endpoint=value;},auth:value=>{required=value;}};
}

test('manual approval creates an isolated key and CEP calls use only that credential',async()=>{
  const f=fixture();
  await f.api.connectExtensionEngine(f.contract);
  const created=f.calls.find(call=>call.method==='tokens.create');
  assert.deepEqual(created.params.groups,['tools']);
  assert.deepEqual(created.params.scopes,['read']);
  assert.equal(created.params.sources,'loopback');
  const call=f.api.extensionEngineCaller(f.contract);
  await call('tools.list',{},new AbortController().signal);
  const last=f.calls.at(-1);
  assert.equal(last.method,'tools.list');
  assert.equal(last.options.authToken,'extension-fixture');
  await f.api.revokeExtensionEngine(f.contract.id);
  assert.equal(f.saved.size,0);
  await assert.rejects(call('tools.list',{},new AbortController().signal),/Approve Engine access/);
});

test('another Engine cannot create, execute or revoke the original extension credential',async()=>{
  const f=fixture();
  await f.api.connectExtensionEngine(f.contract);
  f.endpoint('http://127.0.0.1:8013');
  const count=f.calls.length;
  await assert.rejects(f.api.extensionEngineCaller(f.contract)('tools.list',{},new AbortController().signal),/original Engine/);
  await assert.rejects(f.api.revokeExtensionEngine(f.contract.id),/original Engine/);
  await assert.rejects(f.api.connectExtensionEngine(f.contract),/original Engine/);
  assert.equal(f.calls.slice(count).some(call=>call.method!=='config.get'),false);
  f.endpoint('http://127.0.0.1:8011');
  await f.api.revokeExtensionEngine(f.contract.id);
  assert.equal(f.saved.size,0);
});

test('scoped adapter results are rejected after connection changes during execution',async()=>{
 const f=fixture();await f.api.connectExtensionEngine(f.contract);
 const scope=f.api.extensionEngineScope(f.contract);
 let finish,started;
 const entered=new Promise(resolve=>{started=resolve;});
 const result=scope(async options=>{
  assert.equal(options.authToken,'extension-fixture');started();
  return new Promise(resolve=>{finish=resolve;});
 },new AbortController().signal);
 const outcome=result.catch(error=>error);
 await entered;f.endpoint('http://127.0.0.1:8013');finish('stale answer');
 assert.equal((await outcome).name,'AbortError');
});

test('no key, changed grants, owner switch and disabled authentication fail before guest execution',async()=>{
  const f=fixture();
  const call=f.api.extensionEngineCaller(f.contract);
  await assert.rejects(call('tools.list',{},new AbortController().signal),/Approve Engine access/);
  f.auth(false);
  await assert.rejects(f.api.connectExtensionEngine(f.contract),/Enable Engine API authentication/);
  assert.equal(f.calls.some(call=>call.method==='tokens.create'),false);
  f.auth(true);
  await f.api.connectExtensionEngine(f.contract);
  const changed=f.api.extensionEngineCaller({...f.contract,engine:{...f.contract.engine,groups:['models']}});
  await assert.rejects(changed('models.list',{},new AbortController().signal),/Approve Engine access/);
  f.owner('another-owner');
  await assert.rejects(call('tools.list',{},new AbortController().signal),/connection changed/);
  assert.equal(f.calls.some(call=>call.method==='tools.list'),false);
});
