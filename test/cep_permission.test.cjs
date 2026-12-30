const {test}=require('node:test');const assert=require('node:assert/strict');
const {harness,load}=require('./cepHarness.cjs');
const reply=(body,result)=>({jsonrpc:'2.0',id:body.id,result});
const record=(id='ap_owned',status='pending')=>({id,principal:'agent',method:'mcp:owned',target:'{}',
    created_at:'2026-10-27T10:00:00Z',expires_at:'2026-10-27T10:05:00Z',status});
const normalize=value=>JSON.parse(JSON.stringify(value));
const deferred=()=>{let resolve;return {promise:new Promise(r=>resolve=r),resolve:value=>resolve(value)};};
function storeFor(h,active='session-secret',desktop=false,local=true){
    let token=active,subscriber,synchronize;
    const http={getToken:()=>token,setToken:value=>{token=value;},isLocalEngine:()=>local,request:async()=>{const error=Error('Offline');throw error;},setAuthTokenSyncHandler:handler=>{synchronize=handler;}};
    const connection={subscribe:fn=>{subscriber=fn;}};
    const store=load('src/api/engine/permission/permission.store.ts',{
        zustand:require('zustand'),'../../client':{http,errorMessage:h.errors.errorMessage},'./permission.api':h,
        '../../app/native/native.api':{nativeApi:{isDesktop:()=>desktop,getSessionToken:async()=> ' owned-native-key '}},'../../client/errors':h.errors,
        '../../../store/engine/useConnectionStore':{useConnectionStore:connection},
    }).usePermissionStore;
    store.setState({permissions:{lazy_load_model:true,api_auth:{required:true,tokens:[{name:'key-a'},{name:'key-b'}]}}});
    return {store,http,synchronize:()=>synchronize(),switchConnection:()=>subscriber({host:'new',port:8000,protocol:'http'},{host:'old',port:8000,protocol:'http'})};
}

test('native auth synchronization returns its key without changing the credential outside the request owner',async()=>{
    const h=harness(()=>{throw Error('Unexpected network request');});const {http,synchronize}=storeFor(h,'owned-current',true);
    assert.equal(await synchronize(),'owned-native-key');assert.equal(http.getToken(),'owned-current');
});

test('approval facade sends approval_id, preserves feedback and validates actual identity/status/times',async()=>{
    const h=harness((url,body)=>reply(body,body.method==='approvals.list'?{pending:[record()]}:
        {approval:record(body.params.approval_id,body.method==='approvals.approve'?'approved':'rejected')}));
    assert.equal((await h.permissionApi.getPendingPermissions()).pending[0].created_at,'2026-10-27T10:00:00Z');
    assert.equal((await h.permissionApi.approvePermission('ap_owned')).approval.status,'approved');
    assert.equal((await h.permissionApi.rejectPermission({request_id:'ap_owned',feedback:'Keep this file'})).approval.status,'rejected');
    assert.deepEqual(normalize(h.requests[2].body.params),{approval_id:'ap_owned',feedback:'Keep this file'});
    assert.ok(h.requests.every(r=>r.url==='/v1/cep'));
    const invalid=harness((url,body)=>reply(body,{approval:record('wrong','approved')}));
    await assert.rejects(invalid.permissionApi.approvePermission('ap_owned'),e=>e.statusText==='INVALID_APPROVAL_RESPONSE');
    const wrongStatus=harness((url,body)=>reply(body,{approval:record('ap_owned','pending')}));
    await assert.rejects(wrongStatus.permissionApi.rejectPermission('ap_owned'),e=>e.statusText==='INVALID_APPROVAL_RESPONSE');
});

test('empty pending lists are valid; malformed entries are errors, not an empty success',async()=>{
    const empty=harness((url,body)=>reply(body,{pending:[]}));assert.equal((await empty.permissionApi.getPendingPermissions()).pending.length,0);
    for(const value of [{}, {pending:[{...record(),created_at:'SystemTime { intervals: 1 }'}]}, {pending:[record(),record()]}, {pending:[record('x','used')]}]){
        const h=harness((url,body)=>reply(body,value));await assert.rejects(h.permissionApi.getPendingPermissions(),e=>e.statusText==='INVALID_APPROVAL_RESPONSE');
    }
});

test('approval failure leaves request pending; success removes only its own acknowledged request',async()=>{
    let fail=true;const hold=deferred();const h=harness(async(url,body)=>{
        if(body.method==='approvals.list')return reply(body,{pending:[record('a'),record('b')]});
        await hold.promise;if(fail)throw Error('Owner required');return reply(body,{approval:record(body.params.approval_id,'approved')});
    });const {store}=storeFor(h);await store.getState().fetchPendingPermissions();
    const pending=store.getState().approvePermission('a');assert.equal(store.getState().pendingRequests.length,2);
    await assert.rejects(store.getState().rejectPermission('a'),e=>e.statusText==='APPROVAL_ACTION_PENDING');
    hold.resolve();await assert.rejects(pending,/Owner required/);assert.equal(store.getState().pendingRequests.length,2);
    fail=false;await store.getState().approvePermission('a');assert.deepEqual(store.getState().pendingRequests.map(r=>r.id),['b']);
});

test('stale polls and concurrent decision failures cannot resurrect an approved request',async()=>{
    const holdPoll=deferred(),holdReject=deferred();let polling=false;
    const h=harness(async(url,body)=>{
        if(body.method==='approvals.list'){if(polling)await holdPoll.promise;return reply(body,{pending:[record('a'),record('b')]});}
        if(body.method==='approvals.reject'){await holdReject.promise;throw Error('Reject failed');}
        return reply(body,{approval:record(body.params.approval_id,'approved')});
    });const {store}=storeFor(h);await store.getState().fetchPendingPermissions();polling=true;
    const poll=store.getState().fetchPendingPermissions(),reject=store.getState().rejectPermission('b');
    await store.getState().approvePermission('a');holdReject.resolve();await assert.rejects(reject,/Reject failed/);holdPoll.resolve();await poll;
    assert.deepEqual(store.getState().pendingRequests.map(r=>r.id),['b']);
});

test('pending reads and decisions after reset cannot repopulate a different connection',async()=>{
    const hold=deferred();const h=harness(async(url,body)=>{await hold.promise;return reply(body,body.method==='approvals.list'?{pending:[record()]}:{approval:record('ap_owned','approved')});});
    const {store,switchConnection}=storeFor(h);const poll=store.getState().fetchPendingPermissions(),decision=store.getState().approvePermission('ap_owned');
    switchConnection();hold.resolve();await poll;await assert.rejects(decision,e=>e.statusText==='STALE_PERMISSION_REQUEST');
    assert.equal(store.getState().pendingRequests.length,0);assert.equal(store.getState().error,null);
});

test('legacy authentication toggle never creates keys and preserves the existing inventory', async () => {
    const calls = [];
    const connection = { protocol: 'http', host: '127.0.0.1', port: 8011 };
    let auth = { required: false, tokens: [] };
    const { useEngineStore: store } = load('src/store/engine/useEngineStore.ts', {
        '../../features/api/utils/modelFilter': load('src/features/api/utils/modelFilter.ts', { './requestPayload': {} }),
        zustand: require('zustand'), '../../core/tauri-api': { isTauri: () => false }, '@tauri-apps/api/event': {},
        './useConnectionStore': { useConnectionStore: { getState: () => connection } },
        '../../api': {
            systemApi: {
                getPermission: async () => ({ permission: { api_auth: auth } }),
                generateAuthToken: async () => assert.fail('Toggle must never create a key'),
                updatePermission: async ({ api_auth }) => {
                    assert.deepEqual(api_auth.tokens, auth.tokens);
                    calls.push(api_auth.required ? 'enable' : 'disable');
                    auth = api_auth;
                    return { permission: { api_auth: auth } };
                },
            },
        },
        '@cluaiz/ui/feedback': { toast: { promise: fn => fn() } },
    });
    store.setState({ permissions: { api_auth: auth }, initEngineSettings: async () => {
        calls.push('refresh');
        store.setState({ permissions: { api_auth: auth } });
    } });
    await store.getState().toggleApiAuth();
    await store.getState().toggleApiAuth();
    auth = { ...auth, tokens: ['test-api-key'] };
    await store.getState().toggleApiAuth();
    await store.getState().toggleApiAuth();
    assert.deepEqual(calls, ['enable', 'refresh', 'disable', 'refresh', 'enable', 'refresh', 'disable', 'refresh']);
});
