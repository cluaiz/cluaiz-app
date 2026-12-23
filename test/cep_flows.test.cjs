const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load,harness}=require('./cepHarness.cjs');
const automation=(patch={})=>({name:'weekly',project:'~/work/reports',path:'~/work/reports/.agents/automations/weekly.yaml',format:'yaml',enabled:true,
  triggers:[{id:'schedule_0',kind:'schedule',status:'active'}],...patch});
const runRecord=(patch={})=>({run_id:'run_1',automation:'weekly',project:'~/work/reports',status:'succeeded',created_at:'2026-11-06T18:00:00Z',...patch});
// The home chosen in the Agents section: an Engine project id, or none for Personal
const homeStore=project=>({useAgentsHome:{getState:()=>({home:project??null})}});
// The Engine address the App talks to; what an Engine supports is remembered per address
let engineUrl='http://127.0.0.1:8011';
const connectionStore={useConnectionStore:{getState:()=>({getBaseUrl:()=>engineUrl})}};
function setup(handler,project){
  const h=harness((url,body,options)=>{assert.equal(url,'/v1/cep');return handler(body,options);});
  return {...h,...load('src/api/engine/automation/flows.api.ts',{'../../client/cep':h,'../../client/cepTask':h,'../../client/errors':h.errors,
    '../../../store/workspace/useAgentsHome':homeStore(project),'../../../store/engine/useConnectionStore':connectionStore})};
}
// Adapters run in their own VM realm; compare their objects as plain data.
const plain=value=>JSON.parse(JSON.stringify(value));
const reply=(body,result)=>({jsonrpc:'2.0',id:body.id,result});
const failure=(body,code,message,data)=>({jsonrpc:'2.0',id:body.id,error:{code,message,data}});

test('automations.list sends empty params, reads automations array of the current project',async()=>{
  const broken=automation({name:'broken',enabled:false,triggers:undefined,problems:[{severity:'error',code:'parse_error',path:'',message:'x'}]});
  const h=setup(body=>{assert.equal(body.method,'automations.list');assert.deepEqual(plain(body.params),{});return reply(body,{automations:[automation(),broken]});});
  const items=await h.flowsApi.list();
  assert.deepEqual(items.map(item=>item.name),['weekly','broken']);
  assert.equal(items[0].project,'~/work/reports');
  assert.equal(items[1].problems.length,1);
});

test('every automation call names the chosen home\'s project, so files go to that project',async()=>{
  const sent=[];
  const h=setup(body=>{sent.push([body.method,plain(body.params)]);switch(body.method){
    case 'automations.list':return reply(body,{automations:[automation()]});
    case 'automations.runs':return reply(body,{runs:[runRecord()]});
    case 'automations.save':return reply(body,{automation:automation()});
    case 'automations.run':return reply(body,{run_id:'run_2',task:{},status:'running'});
    case 'automations.delete':return reply(body,{removed:'weekly'});
    case 'automations.get':return reply(body,{automation:automation(),format:'yaml',text:'name: weekly\n'});
    case 'automations.enable':case 'automations.disable':return reply(body,{automation:automation()});
    case 'automations.validate':return reply(body,{valid:true,problems:[]});
    default:throw Error(body.method);
  }},'cluaiz-brand-6a0a31');
  await h.flowsApi.list();await h.flowsApi.runs();await h.flowsApi.get({name:'weekly'});
  await h.flowsApi.save({text:'name: weekly\n',format:'yaml'});await h.flowsApi.run({name:'weekly'});
  await h.flowsApi.enable({name:'weekly'});await h.flowsApi.disable({name:'weekly'});
  await h.flowsApi.validate({name:'weekly'});await h.flowsApi.remove({name:'weekly'});
  assert.equal(sent.length,9);
  for(const [method,params] of sent)assert.equal(params.project,'cluaiz-brand-6a0a31',method);
  // Personal is chosen: no project is sent, and the Engine uses its default workspace
  const none=setup(body=>{assert.equal(plain(body.params).project,undefined);return reply(body,{automations:[]});});
  await none.flowsApi.list();
  // Another home is chosen: its id is sent
  const other=setup(body=>{assert.equal(plain(body.params).project,'reports-1a2b3c');return reply(body,{automations:[]});},'reports-1a2b3c');
  await other.flowsApi.list();
});

test('malformed lists are failures, not an empty screen',async()=>{
  for(const value of [null,{},{automations:null},{automations:[automation({project:undefined})]},{automations:[automation({enabled:'yes'})]}]){
    const h=setup(body=>reply(body,value));
    await assert.rejects(h.flowsApi.list(),{statusText:'INVALID_FLOWS_RESPONSE'});
  }
});

test('enable and disable send only name (+permissions_confirmed) and answer for the same automation',async()=>{
  const ref={name:'weekly'};
  const sent=[];
  const h=setup(body=>{sent.push(body);return reply(body,{automation:automation({enabled:body.method==='automations.enable'})});});
  assert.equal((await h.flowsApi.enable(ref)).enabled,true);
  assert.equal((await h.flowsApi.enable(ref,true)).enabled,true);
  assert.equal((await h.flowsApi.disable(ref)).enabled,false);
  assert.deepEqual(plain(sent.map(body=>body.params)),[{name:'weekly'},{name:'weekly',permissions_confirmed:true},{name:'weekly'}]);
  const other=setup(body=>reply(body,{automation:automation({name:'other'})}));
  await assert.rejects(other.flowsApi.enable(ref),{statusText:'INVALID_FLOWS_RESPONSE'});
});

test('a permissions_unconfirmed refusal exposes what the automation still needs',async()=>{
  const h=setup(body=>failure(body,-32005,'not confirmed',{type:'permissions_unconfirmed',
    permissions_missing:{methods:['fs.read'],folders:[],scopes:['exec']}}));
  const error=await h.flowsApi.enable({name:'weekly'}).catch(reason=>reason);
  assert.deepEqual(plain(h.missingPermissions(error)),{methods:['fs.read'],scopes:['exec']});
  const other=setup(body=>failure(body,-32004,'no automation',{type:'automation_not_found'}));
  assert.equal(other.missingPermissions(await other.flowsApi.enable({name:'x'}).catch(reason=>reason)),null);
});

test('run returns the run id; runs and run_get validate and normalize Engine automation records',async()=>{
  const h=setup(body=>{
    if(body.method==='automations.run'){assert.deepEqual(plain(body.params),{name:'weekly'});return reply(body,{task:{task_id:'t',method:'automations.run',status:'working'},run_id:'run_1',status:'running'});}
    // An Engine from before `personal` refuses it; the App then sends the old call and keeps the current folder's runs
    if(body.method==='automations.runs'&&plain(body.params).personal)return failure(body,-32602,'unknown field `personal`');
    if(body.method==='workspace.get')return reply(body,{path:'~/work/reports'});
    if(body.method==='automations.runs'){assert.deepEqual(plain(body.params),{});return reply(body,{runs:[runRecord()],next:null});}
    assert.equal(body.method,'automations.run_get');
    assert.deepEqual(plain(body.params),{run_id:'run_1',limit:1000});
    return reply(body,{run:runRecord(),steps:[{id:'closed',kind:'tool',status:'succeeded',attempts:[{ms:12,error:null}]}]});
  });
  assert.equal(await h.flowsApi.run({name:'weekly'}),'run_1');
  const runs=await h.flowsApi.runs();
  assert.equal(runs[0].run_id,'run_1');
  assert.equal(runs[0].automation,'weekly');
  assert.equal((await h.flowsApi.runGet('run_1')).steps[0].id,'closed');
  const wrong=setup(body=>reply(body,{run:runRecord({run_id:'run_2'}),steps:[]}));
  await assert.rejects(wrong.flowsApi.runGet('run_1'),{statusText:'INVALID_FLOWS_RESPONSE'});
  const bad=setup(body=>reply(body,{runs:[runRecord({status:'done'})]}));
  await assert.rejects(bad.flowsApi.runs(),{statusText:'INVALID_FLOWS_RESPONSE'});
  const oldName=setup(body=>reply(body,{runs:[runRecord({automation:undefined,flow:'weekly'})]}));
  await assert.rejects(oldName.flowsApi.runs(),{statusText:'INVALID_FLOWS_RESPONSE'});
});

test('get, schema, validate, save, delete, rerun_from and explain/draft/fix match Engine v0.3.0 contract',async()=>{
  const ref={name:'weekly'};const sent={};
  const h=setup(body=>{
    sent[body.method]=plain(body.params);
    switch(body.method){
      case 'automations.get':return reply(body,{automation:automation(),format:'yaml',text:'automation: cluaiz.automation/1\n'});
      case 'automations.schema':return reply(body,{version:'cluaiz.automation/1',versions:['cluaiz.automation/1'],formats:['json','yaml'],schema:{}});
      case 'automations.nodes':return reply(body,{nodes:[{ref:'fs.read',step:'call',source:'fs'}],steps:[],triggers:[],operators:[]});
      case 'automations.validate':return reply(body,{valid:false,problems:[{severity:'error',code:'x',path:'/steps',message:'bad'}]});
      case 'automations.save':return reply(body,{automation:automation(),permissions:{},problems:[]});
      case 'automations.delete':return reply(body,{removed:'weekly',project:'~/work/reports',runs_removed:1,runs_cancelled:0});
      case 'automations.rerun_from':return reply(body,{run_id:'run_2',status:'running'});
      case 'automations.explain':return reply(body,{summary:'Runs weekly',triggers:['manual'],steps:[{id:'s1',text:'set'}],touches:[],warnings:[]});
      case 'automations.draft':return reply(body,{task:{task_id:'task_draft',method:'automations.draft',status:'completed'}});
      case 'automations.fix':return reply(body,{task:{task_id:'task_fix',method:'automations.fix',status:'completed'}});
      case 'tasks.result':return reply(body,{automation:{name:'drafted'},text:'automation: cluaiz.automation/1\n',format:'yaml',explanation:{summary:'d',triggers:[],steps:[],touches:[],warnings:[]},problems:[],permissions_needed:{},missing:[],test_run_id:null,test:null,model:'m'});
    }
  });
  assert.equal((await h.flowsApi.get(ref)).text,'automation: cluaiz.automation/1\n');
  assert.deepEqual(sent['automations.get'],{name:'weekly',as:'text'});
  assert.equal(await h.flowsApi.schemaVersion(),'cluaiz.automation/1');
  assert.equal((await h.flowsApi.nodes()).nodes[0].ref,'fs.read');
  assert.equal((await h.flowsApi.validate({text:'x',format:'yaml'})).problems.length,1);
  assert.equal((await h.flowsApi.save({text:'x',format:'yaml',overwrite:true})).name,'weekly');
  assert.deepEqual(sent['automations.save'],{text:'x',format:'yaml',overwrite:true});
  await h.flowsApi.remove(ref);
  assert.deepEqual(sent['automations.delete'],{name:'weekly'});
  assert.equal(await h.flowsApi.rerunFrom('run_1','report'),'run_2');
  assert.deepEqual(sent['automations.rerun_from'],{run_id:'run_1',from:'report'});
  assert.equal((await h.flowsApi.explain({name:'weekly'})).summary,'Runs weekly');
  assert.equal((await h.flowsApi.draft({request:'hello'})).model,'m');
  assert.equal((await h.flowsApi.fix({run_id:'run_1'})).model,'m');
  const wrongRemove=setup(body=>reply(body,{removed:'other',project:'~/work/reports'}));
  await assert.rejects(wrongRemove.flowsApi.remove(ref),{statusText:'INVALID_FLOWS_RESPONSE'});
  const wrongGet=setup(body=>reply(body,{automation:automation(),format:'toml',text:''}));
  await assert.rejects(wrongGet.flowsApi.get(ref),{statusText:'INVALID_FLOWS_RESPONSE'});
});

test('Personal asks for its own runs with personal: true; a project home sends only its project',async()=>{
  engineUrl='http://127.0.0.1:8017';
  const sent=[];
  const h=setup(body=>{sent.push(plain(body.params));return reply(body,{runs:[runRecord()],next:null});});
  await h.flowsApi.runs();await h.flowsApi.runs({name:'weekly'});
  assert.deepEqual(sent,[{personal:true},{name:'weekly',personal:true}]);
  const project=[];
  const p=setup(body=>{project.push(plain(body.params));return reply(body,{runs:[]});},'reports-1a2b3c');
  await p.flowsApi.runs();await p.flowsApi.runs({name:'weekly'});
  assert.deepEqual(project,[{project:'reports-1a2b3c'},{name:'weekly',project:'reports-1a2b3c'}]);
});

test('an Engine without personal is asked once per address; its runs are kept by the current folder',async()=>{
  engineUrl='http://127.0.0.1:8012';
  const sent=[];
  const runs=[runRecord({run_id:'run_p',project:'C:\\Users\\me\\.cluaiz\\workspace\\'}),runRecord({run_id:'run_x',project:'D:/work/reports'})];
  const h=setup(body=>{sent.push([body.method,plain(body.params)]);
    if(body.method==='workspace.get')return reply(body,{path:'c:/users/me/.cluaiz/workspace'});
    if(plain(body.params).personal)return failure(body,-32602,'Invalid params: unknown field `personal`, expected one of `name`, `project`');
    return reply(body,{runs,next:null});});
  assert.deepEqual((await h.flowsApi.runs()).map(item=>item.run_id),['run_p']);
  assert.deepEqual((await h.flowsApi.runs()).map(item=>item.run_id),['run_p']);
  assert.deepEqual(sent.filter(([method,params])=>method==='automations.runs'&&params.personal).length,1,'refused once, then not asked again');
  engineUrl='http://127.0.0.1:8013';
  await h.flowsApi.runs();
  assert.equal(sent.filter(([method,params])=>method==='automations.runs'&&params.personal).length,2,'another Engine is asked again');
});

test('when the old list cannot tell a run\'s folder, Personal shows the whole list; other errors stay errors',async()=>{
  engineUrl='http://127.0.0.1:8014';
  const refuse=body=>failure(body,-32602,'unknown field `personal`');
  const noProject=setup(body=>plain(body.params).personal?refuse(body):body.method==='workspace.get'?reply(body,{path:'/home/me'})
    :reply(body,{runs:[runRecord({run_id:'run_a',project:'/home/me'}),runRecord({run_id:'run_b',project:undefined})]}));
  assert.deepEqual((await noProject.flowsApi.runs()).map(item=>item.run_id),['run_a','run_b']);
  engineUrl='http://127.0.0.1:8015';
  const noFolder=setup(body=>plain(body.params).personal?refuse(body):body.method==='workspace.get'?failure(body,-32002,'forbidden')
    :reply(body,{runs:[runRecord({run_id:'run_a',project:'/home/me'}),runRecord({run_id:'run_b',project:'/other'})]}));
  assert.deepEqual((await noFolder.flowsApi.runs()).map(item=>item.run_id),['run_a','run_b']);
  engineUrl='http://127.0.0.1:8016';
  const down=setup(body=>failure(body,-32603,'automation storage unavailable'));
  await assert.rejects(down.flowsApi.runs(),/automation storage unavailable/);
});

test('an open editor keeps the project it was opened in when another home is chosen',async()=>{
  engineUrl='http://127.0.0.1:8018';
  let home='first-1a2b3c';
  const sent=[];
  const h=harness((url,body)=>{sent.push([body.method,plain(body.params)]);switch(body.method){
    case 'automations.get':return reply(body,{automation:automation(),format:'yaml',text:'name: weekly\n'});
    case 'automations.save':case 'automations.enable':case 'automations.disable':return reply(body,{automation:automation()});
    case 'automations.validate':return reply(body,{valid:true,problems:[]});
    case 'automations.run':return reply(body,{run_id:'run_2',task:{},status:'running'});
    case 'automations.runs':return reply(body,{runs:[runRecord()],next:null});
    default:throw Error(body.method);
  }});
  const api=load('src/api/engine/automation/flows.api.ts',{'../../client/cep':h,'../../client/cepTask':h,'../../client/errors':h.errors,
    '../../../store/workspace/useAgentsHome':{useAgentsHome:{getState:()=>({home})}},'../../../store/engine/useConnectionStore':connectionStore});
  const calls=async editor=>{
    await editor.get({name:'weekly'});await editor.validate({text:'name: weekly\n',format:'yaml'});
    await editor.save({text:'name: weekly\n',format:'yaml'});await editor.enable({name:'weekly'});await editor.disable({name:'weekly'});
    await editor.run({name:'weekly'});await editor.runCopy({name:'weekly'});await editor.runs({name:'weekly'});
  };
  const opened=api.flowsIn(home);
  home='second-4d5e6f';
  await calls(opened);
  assert.equal(sent.length,8);
  for(const [method,params] of sent)assert.equal(params.project,'first-1a2b3c',method);
  // Opened in Personal: no project is sent (runs ask for Personal's own), whichever project is chosen now
  sent.length=0;
  await calls(api.flowsIn(null));
  for(const [method,params] of sent)assert.equal(params.project,undefined,method);
  assert.deepEqual(sent.at(-1),['automations.runs',{name:'weekly',personal:true}]);
  // The list and other calls still follow the home chosen now
  sent.length=0;
  await api.flowsApi.save({text:'name: weekly\n',format:'yaml'});
  assert.equal(sent[0][1].project,'second-4d5e6f');
});

test('older runs are read page by page with the Engine\'s next cursor, in a project and in Personal',async()=>{
  engineUrl='http://127.0.0.1:8019';
  const sent=[];
  const h=setup(body=>{sent.push(plain(body.params));return reply(body,{runs:[runRecord({run_id:plain(body.params).after?'run_old':'run_new'})],next:plain(body.params).after?null:'run_new'});},'first-1a2b3c');
  const first=await h.flowsApi.runsPage({name:'weekly'});
  assert.deepEqual([first.runs.map(item=>item.run_id),first.next],[['run_new'],'run_new']);
  const older=await h.flowsApi.runsPage({name:'weekly'},first.next);
  assert.deepEqual([older.runs.map(item=>item.run_id),older.next],[['run_old'],null]);
  assert.deepEqual(sent,[{name:'weekly',project:'first-1a2b3c'},{name:'weekly',after:'run_new',project:'first-1a2b3c'}]);
  const personal=[];
  const p=setup(body=>{personal.push(plain(body.params));return reply(body,{runs:[],next:'run_9'});});
  assert.equal((await p.flowsApi.runsPage(undefined,'run_5')).next,'run_9');
  assert.deepEqual(personal,[{after:'run_5',personal:true}]);
});
