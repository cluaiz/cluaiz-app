const {test}=require('node:test'),assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');
const errors=load('src/api/client/errors.ts',{});
const {CepError}=load('src/api/client/cep.ts',{'./client':{},'./errors':errors});
const view={method:'system.exec',task_id:'t1',status:'working',events:[],next:0};
const key='tab';
function setup(callCep, navigator) {
    const storage={};
    const localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v,removeItem:k=>delete storage[k]};
    const build=()=>load('src/features/workspace/hooks/terminalTasks.ts',{
        '../../../api/client/cep':{callCep,CepError},'../../../api/client/cepTask':{cancelCepTask:(method,id)=>callCep('tasks.cancel',{task_id:id})},
        '../../../api/client/errors':errors
    },{localStorage,navigator,TextEncoder,TypeError,setTimeout:fn=>setTimeout(fn,1)});
    return {build,storage};
}
test('close and reconnect after lost network: never dispatch twice, resume cursor and wait for exit',async()=>{
    const calls=[],output=[];
    let count=0;
    const {build,storage}=setup(async(method,p)=>{
        calls.push(method);
        if(method==='system.exec')return {task:view};
        if(method==='tasks.result')return {exit_code:0};
        if(++count===1)return {...view,events:[{output:'hello'}],next:1};
        assert.equal(p.after,1);
        if(count===2)throw new TypeError('offline');
        return {...view,status:'completed',events:[{output:'world'}],next:2};
    });
    await build().startTerminal(key,'private command');
    assert.ok(!JSON.stringify(storage).includes('private command'));
    const reopened=build();
    await assert.rejects(reopened.startTerminal(key,'again'),/already attached/);
    const result=await reopened.watchTerminal(key,reopened.ticket(key),new AbortController().signal,s=>output.push(s));
    assert.equal(result.exit_code,0);
    assert.equal(output.filter(s=>s==='hello').length,1);
    assert.equal(output.at(-1),'world');
    assert.deepEqual(calls,['system.exec','tasks.get','tasks.get','tasks.get','tasks.result']);
    assert.equal(reopened.ticket(key),undefined);
});
test('unknown launch result is never repeated',async()=>{
    let starts=0;
    const {build}=setup(async()=>{starts++;throw new TypeError('offline')});
    await assert.rejects(build().startTerminal(key,'build'),/offline/);
    assert.equal(starts,1);
});
test('Stop targets the receipt, closing the view keeps it',async()=>{
    const calls=[];
    const {build}=setup(async(m,p)=>{calls.push([m,p]);return {task:view}});
    const api=build(),job=await api.startTerminal(key,'run'),controller=new AbortController();
    controller.abort();
    await assert.rejects(api.watchTerminal(key,job,controller.signal,()=>{}));
    assert.equal(api.ticket(key).id,'t1');
    await api.stopTerminal('t1',new AbortController().signal);
    assert.equal(calls.length,2);
    assert.equal(calls[1][0],'tasks.cancel');assert.equal(calls[1][1].task_id,'t1');
});
test('wrong task output is never rendered',async()=>{
    const {build}=setup(async()=>({...view,task_id:'other',events:[{output:'secret'}],next:1}));
    await assert.rejects(build().watchTerminal(key,{id:'t1'},new AbortController().signal,()=>assert.fail()),/Invalid terminal/);
});
for(const mode of ['recover','stop','forbidden','exhaust'])test('project validation '+mode,async()=>{
    let attempts=0;
    const labels=[],c=new AbortController();
    const projectsApi={get:async()=>{
        attempts++;
        if(mode==='recover'&&attempts===3)return {id:'a'};
        if(mode==='forbidden')throw new errors.ApiError('denied',403);
        throw new TypeError('offline');
    }};
    const api=load('src/features/chat/utils/codeWait.ts',{'../../../api/engine/projects/projects.api':{projectsApi},'../../../api/client/errors':errors},
        {TypeError,setTimeout:fn=>setTimeout(fn,1)});
    const job=api.waitForProject('a',c.signal,label=>{labels.push(label);if(mode==='stop')c.abort()});
    if(mode==='recover')assert.equal((await job).id,'a');else await assert.rejects(job);
    assert.equal(attempts,mode==='recover'?3:mode==='exhaust'?6:1);
    if(mode==='exhaust')assert.deepEqual(labels.map(s=>s.split(' ').pop()),['1s','2s','4s','8s','16s']);
});

test('launch in progress is not overwritten across tab remounts',async()=>{
    let release;
    const {build}=setup(()=>new Promise(done=>{release=done}));
    const api=build(),first=api.startTerminal(key,'one');
    await assert.rejects(api.startTerminal(key,'two'),/starting/);
    release({task:view});
    await first;
    assert.equal(api.ticket(key).id,'t1');
});
test('finished timeout releases the tab',async()=>{
    const {build}=setup(async m=>{
        if(m==='system.exec')return {task:view};
        if(m==='tasks.get')return {...view,status:'failed'};
        throw new CepError(-32009,'expired',{type:'timeout'});
    });
    const api=build(),job=await api.startTerminal(key,'long');
    await assert.rejects(api.watchTerminal(key,job,new AbortController().signal,()=>{}),/expired/);
    assert.equal(api.ticket(key),undefined);
});
function editor(disk={}){
    const writes=[],errors=[];
    const api=load('src/store/workspace/useProjectStore.ts',{
        zustand:require('zustand'),'../../api/engine/projects/projects.api':{},'../notebook/workProjects':{},
        '../../api':{},'@cluaiz/ui/feedback':{toast:{error:s=>errors.push(s)}},'../../core/engineBridge':{isTauri:()=>false},
        './workspaceDisk':{syncFileToDisk:(root,file,text)=>new Promise(done=>writes.push({text,done})),
            isWindowsEnv:()=>false,isMediaFileExt:()=>false,listFilesFromDisk:async()=>[],...disk}
    });
    const store=api.useProjectStore;
    const file='src/index.ts';
    store.setState({activeProjectId:'A',projects:{A:{id:'A',rootPath:'/project',activeFilePath:file,
        files:{[file]:{path:file,content:'old'},'src/removed.ts':{path:'src/removed.ts'}},openFilePaths:[file],folders:['src']}}});
    return {writes,errors,store,refresh:()=>api.refreshCodeFiles('A','/project',['src']),edit:text=>store.getState().updateFileContent(file,text),
        current:()=>store.getState().getActiveFile(),flush:()=>api.waitForWorkspaceWrites('/project')};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('rapid typing saves the newest content in order before a build',async()=>{
    const {edit,current,writes,flush}=editor();
    edit('first');await tick();edit('second');edit('third');await tick();
    assert.equal(writes.length,1);assert.equal(current().isModified,true);
    let ready=false;const build=flush().then(()=>ready=true);
    writes[0].done(true);await tick();
    assert.equal(writes[1].text,'third');assert.equal(ready,false);
    writes[1].done(true);await build;
    assert.equal(current().isModified,false);assert.equal(ready,true);
});
test('failed save blocks build and a successful manual save unblocks it',async()=>{
    const {edit,current,writes,flush,errors}=editor();
    edit('mine');await tick();writes[0].done(false);
    await assert.rejects(flush(),/could not be saved/);
    assert.equal(current().isModified,true);assert.equal(errors.length,1);
    edit('mine');await tick();writes[1].done(true);await flush();
    assert.equal(current().isModified,false);
});
test('empty folder refresh drops stale children and retains open editor',async()=>{
    const {store,current}=editor();
    await store.getState().loadFolderChildren('src');
    assert.equal(store.getState().getActiveProject().files['src/removed.ts'],undefined);
    assert.equal(current().content,'old');
});

test('a second window cannot dispatch while a receipt is pending', async () => {
    let calls = 0;
    const {build} = setup(async () => { calls++; }, {locks: {
        request: (name, options, run) => {
            assert.equal(name, key);
            assert.equal(options.ifAvailable, true);
            return run(null);
        },
    }});
    await assert.rejects(build().startTerminal(key, 'build'), /another window/);
    assert.equal(calls, 0);
});

test('terminal accepts composed input and keeps multiline paste on one editable line', () => {
    const {terminalInput} = load('src/features/workspace/hooks/terminalInput.ts', {});
    assert.equal(terminalInput('नमस्ते 🚀'), 'नमस्ते 🚀');
    assert.equal(terminalInput('npm\r\nrun\tbuild\n'), 'npm run build ');
    for (const input of ['\x1b[D', 'echo\x00test', '\x9b31m', '\x7f']) assert.equal(terminalInput(input), '');
});

test('interactive keyboard preserves order and stops on detach', async () => {
    const packets=[];
    let release;
    const {build}=setup(async (m,p)=>{
        assert.equal(m,'system.terminal_input');
        assert.equal(p.task_id,'t1');
        packets.push(p.data);
        if(packets.length===1) await new Promise(r=>{release=r});
        return {accepted:true};
    });
    const c=new AbortController();
    const send=build().terminalKeyboard('t1',c.signal,()=>assert.fail('unexpected rejection'));
    send('a');send('नमस्ते');send('\r');
    assert.deepEqual(packets,['a']);
    release();
    await new Promise(setImmediate);
    assert.deepEqual(packets,['a','नमस्ते\r']);
    c.abort();send('stale');
    assert.equal(packets.length,2);
});
test('input failure never retries or flushes pending text', async () => {
    let attempts=0,errors=0;
    const {build}=setup(async()=>{attempts++;throw new TypeError('offline')});
    const send=build().terminalKeyboard('t1',new AbortController().signal,()=>errors++);
    send('a');send('\r');
    await new Promise(setImmediate);
    assert.equal(attempts,1);assert.equal(errors,1);
    send('x'.repeat(8193));assert.equal(attempts,1);assert.equal(errors,2);
});

test('an oversized paste blocks the following Enter instead of submitting a partial line', async () => {
    const keys=[];
    const {build}=setup(async(m,p)=>{keys.push(p.data);return {accepted:true}});
    let errors=0;
    const send=build().terminalKeyboard('t1',new AbortController().signal,()=>errors++);
    send('first');send('अ'.repeat(2800));send('\r');
    await new Promise(setImmediate);
    assert.deepEqual(keys,['first']);assert.ok(errors>0);
});

const toolDisk={
    listFilesFromDisk:async dir=>dir==='/project'?[{path:'src',name:'src',isFolder:true}]:[{path:'offer.js',name:'offer.js'}],
    detectLanguageFromPath:()=> 'javascript',
    readFileFromDisk:async()=> 'changed by tool'
};
test('tool result refreshes an expanded folder and a clean open file',async()=>{
    const {store,current,refresh,errors}=editor(toolDisk);
    await refresh();
    assert.deepEqual(errors,[]);
    assert.ok(store.getState().projects.A.files['src/offer.js']);
    assert.equal(store.getState().projects.A.files['src/removed.ts'],undefined);
    assert.equal(current().content,'changed by tool');
});
test('typing during a tool refresh wins over stale disk contents',async()=>{
    let finish;
    const {refresh,current,edit,writes}=editor({...toolDisk,readFileFromDisk:()=>new Promise(resolve=>{finish=resolve})});
    const pending=refresh();await tick();
    edit('my newer change');await tick();
    finish('older tool response');await pending;
    assert.equal(current().content,'my newer change');
    writes[0].done(true);await tick();
});
test('switching project during a tool refresh stops further reads',async()=>{
    let reads=0;
    const {store,refresh,current}=editor({...toolDisk,readFileFromDisk:async()=>{reads++;return 'wrong project'}});
    store.setState({activeProjectId:'B'});
    await refresh();
    assert.equal(reads,0);
});

test('removed folder drops stale children and preserves the open buffer',async()=>{
    const {store,refresh}=editor({...toolDisk,listFilesFromDisk:async()=>[]});
    await refresh();
    const project=store.getState().projects.A;
    assert.ok(project.files['src/index.ts']);
    assert.equal(project.files['src/removed.ts'],undefined);
    assert.equal(project.folders.includes('src'),false);
});
test('partial listings cannot remove cached children',async()=>{
    const {store,refresh}=editor({...toolDisk,listFilesFromDisk:async(dir,root,recurse,partial)=>{partial();return []}});
    await refresh();
    assert.ok(store.getState().projects.A.files['src/removed.ts']);
});
test('command lines: only that refusal offers the switch, and the switch keeps the approval setting',async()=>{
    const sent=[];
    const api=load('src/features/workspace/hooks/terminalShell.ts',{'../../../api/client/cep':{CepError},
        '../../../api/engine/config/config.api':{getConfig:async()=>({exec:{allow_shell:false,without_approval:false}}),setConfig:async(...a)=>{sent.push(a)}}},{});
    const refused=(code,message)=>api.shellIsOff(new CepError(code,message));
    assert.equal(refused(-32602,'A shell line needs permission.json `exec.allow_shell`; send `program` and `args`'),true);
    assert.equal(refused(-32602,'unknown field `background`'),false);
    assert.equal(refused(-32002,'exec.allow_shell'),false);
    assert.equal(api.shellIsOff(new Error('exec.allow_shell')),false);
    assert.equal(sent.length,0);
    await api.allowShell();
    assert.equal(JSON.stringify(sent),JSON.stringify([['engine',{exec:{allow_shell:true,without_approval:false}}]]));
});
