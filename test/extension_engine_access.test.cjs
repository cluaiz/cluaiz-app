const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {load}=require('./cepHarness.cjs');

function fixture(revokeFailure, listedKeys=[]) {
  class CepError extends Error { constructor(code){super('fixture CEP error');this.code=code;} }
  let token='owner-fixture', endpoint='http://127.0.0.1:8011', required=true;
  let discovery={methods:[{name:'tokens.create',params:['name','groups','scopes','sources','rate_limits'].map(name=>({name})),'x-cep':{owner_only:true}},{name:'tokens.list'},{name:'tokens.revoke'}]};
  const saved=new Map(), calls=[];
  const api=load('src/extensions/engineConnection.ts',{
    '../api/client/client':{client:{getProtocol:()=> 'http',getBaseUrl:()=>endpoint,getToken:()=>token}},
    '../api/client/cep':{CepError,callCep:async(method,params,options)=>{
      calls.push({method,params,options});
      if(method==='config.get')return {engine:{api_auth:{required}}};
      if(method==='rpc.discover'){if(discovery instanceof Error)throw discovery;return discovery;}
      if(method==='tokens.create')return {name:params.name,token:'extension-fixture'};
      if(method==='tokens.revoke'){if(revokeFailure)throw typeof revokeFailure==='number'?new CepError(revokeFailure):revokeFailure;return {};}
      if(method==='tokens.list')return {tokens:listedKeys};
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
  return {api,calls,saved,contract,owner:value=>{token=value;},endpoint:value=>{endpoint=value;},auth:value=>{required=value;},discovery:value=>{discovery=value;},CepError};
}

test('unsupported or malformed discovery never creates a key or executes a guest call',async()=>{
 const valid={name:'tokens.create',params:['name','groups','scopes','sources','rate_limits'].map(name=>({name})),'x-cep':{owner_only:true}};
 for(const discovery of [null,{}, {methods:[]}, {methods:[{name:'tokens.create',params:[]}]},
  {methods:[{...valid,'x-cep':{}},{name:'tokens.list'},{name:'tokens.revoke'}]},
  {methods:[valid,valid,{name:'tokens.list'},{name:'tokens.revoke'}]},
  ...['name','groups','scopes','sources','rate_limits'].map(missing=>({methods:[{...valid,params:valid.params.filter(p=>p.name!==missing)},{name:'tokens.list'},{name:'tokens.revoke'}]}))]){
  const f=fixture();f.discovery(discovery);
  await assert.rejects(f.api.connectExtensionEngine(f.contract),/does not support scoped extension keys/);
  assert.equal(f.saved.size,0);assert.equal(f.calls.some(c=>c.method==='tokens.create'),false);
 }
 const f=fixture();await f.api.connectExtensionEngine(f.contract);f.discovery({methods:[]});
 await assert.rejects(f.api.extensionEngineCaller(f.contract)('tools.list',{},new AbortController().signal),/does not support/);
 assert.equal(f.calls.some(c=>c.method==='tools.list'),false);
});

test('discovery method absence is explained; transport and permission errors remain failures',async()=>{
 const f=fixture();f.discovery(new f.CepError(-32601));
 await assert.rejects(f.api.connectExtensionEngine(f.contract),/does not support/);
 for(const error of [Error('offline'),new f.CepError(-32003)]){
  const g=fixture();g.discovery(error);await assert.rejects(g.api.connectExtensionEngine(g.contract),e=>e===error);
  assert.equal(g.calls.some(c=>c.method==='tokens.create'),false);
 }
});

test('turning authentication off after approval stops guest execution without changing Engine settings',async()=>{
 const f=fixture();await f.api.connectExtensionEngine(f.contract);f.auth(false);
 let executed=false;
 await assert.rejects(f.api.extensionEngineScope(f.contract)(async()=>{executed=true;},new AbortController().signal),/Enable Engine API authentication/);
 assert.equal(executed,false);assert.equal(f.saved.size,1);
 assert.equal(f.calls.some(c=>c.method==='config.set'),false);
});

test('explicit revoke forgets a deleted key only after the Engine confirms absence',async()=>{
 const f=fixture(-32004);await f.api.connectExtensionEngine(f.contract);
 await f.api.revokeExtensionEngine(f.contract.id);
 assert.equal(f.saved.size,0);
 assert.equal(f.calls.filter(call=>call.method==='tokens.list').length,1);
});

test('network, permission, malformed lists and still-present keys retain the local credential',async()=>{
 for(const [failure,keys]of [[Error('offline'),[]],[-32003,[]],[-32004,null],[-32004,[{}]]]){
  const f=fixture(failure,keys);await f.api.connectExtensionEngine(f.contract);
  await assert.rejects(f.api.revokeExtensionEngine(f.contract.id));assert.equal(f.saved.size,1);
 }
 // The list is deliberately mutable to simulate an Engine that still lists the key.
 const keys=[],g=fixture(-32004,keys);await g.api.connectExtensionEngine(g.contract);
 keys.push({name:[...g.saved.values()][0].value.keyName});
 await assert.rejects(g.api.revokeExtensionEngine(g.contract.id));assert.equal(g.saved.size,1);
});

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
