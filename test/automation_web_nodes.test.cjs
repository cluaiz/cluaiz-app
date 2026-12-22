const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const doc=load('src/features/automation/model/flowDoc.ts',{yaml});
const presets=load('src/features/automation/model/presets.ts',{'./flowDoc':doc});
const web=load('src/features/automation/model/webNodes.ts',{});
const fields=load('src/features/automation/nodes/web/webFields.ts',{});
const plain=value=>JSON.parse(JSON.stringify(value));

test('the Web and data group has the seven nodes, each one tool step on a registry tool',()=>{
  assert.deepEqual(plain(web.WEB_PRESETS.map(p=>p.title)),['HTTP request','Read a web page','Find links','Crawl a site','Browser','SQL query','MongoDB']);
  for(const preset of web.WEB_PRESETS){
    assert.equal(preset.kind,'tool');
    assert.equal(preset.steps.length,1);
    assert.ok(web.webNode(preset.steps[0].tool),preset.steps[0].tool+' is a web node');
  }
});

test('each node writes the YAML the Engine reads (tool: <kind>:<tool>/<function>, with: the tool input)',()=>{
  const want={
    'HTTP request':'- id: http_request\n  tool: plugin:http-request/http_request\n  with:\n    method: GET\n    url: ""\n',
    'Read a web page':'- id: read_page\n  tool: plugin:web-search/web_fetch\n  with:\n    url: ""\n    format: text\n',
    'Find links':'- id: find_links\n  tool: plugin:web-search/web_discover\n  with:\n    discover_url: ""\n',
    'Crawl a site':'- id: crawl_site\n  tool: plugin:web-search/web_crawl\n  with:\n    crawl_url: ""\n    depth: 1\n    max_pages: 4\n',
    'Browser':'- id: browser\n  tool: mcp:browser/agent_browser_open\n  with:\n    url: ""\n',
    'SQL query':'- id: sql_query\n  tool: mcp:sql-database/execute_sql\n  with:\n    sql: ""\n',
    'MongoDB':'- id: mongodb\n  tool: mcp:mongodb/find\n  with:\n    connectionId: preconfigured\n    database: ""\n    collection: ""\n    filter: {}\n',
  };
  for(const preset of web.WEB_PRESETS){
    const steps=plain(presets.presetSteps(preset,new Set()));
    assert.equal(yaml.stringify(steps),want[preset.title],preset.title);
  }
  const used=new Set(['http_request']);
  assert.equal(plain(presets.presetSteps(web.WEB_PRESETS[0],used))[0].id,'http_request_2','a second HTTP node gets a fresh id');
});

test('a node is installed when tools.list has its tool; listed when automations.nodes has the function',()=>{
  const tools=new Set(['plugin:web-search','mcp:browser','mcp:sql-database']);
  assert.equal(web.installed('plugin:web-search/web_crawl',tools),true);
  assert.equal(web.installed('mcp:browser/agent_browser_open',tools),true,'an MCP tool that never started is still installed');
  assert.equal(web.installed('plugin:http-request/http_request',tools),false);
  assert.equal(web.installed('mcp:sql-database-write/execute_sql',tools),false,'the write tool is its own tool');
  assert.equal(web.installed('plugin:http-request/http_request',null),true,'no note while tools.list is read');
  assert.equal(web.listed('mcp:browser/agent_browser_open',[{ref:'mcp:browser/agent_browser_click'}]),false);
  assert.equal(web.listed('plugin:web-search/web_fetch',[{ref:'plugin:web-search/web_fetch'}]),true);
  assert.equal(web.toolTitle('plugin:http-request/http_request'),'HTTP Request');
  assert.equal(web.webNode('mcp:mongodb-write/insert-many'),'mongo');
  assert.equal(web.webNode('mcp:other/x'),null);
});

test('HTTP body: one kind at a time, only on a write; a move to a read drops it',()=>{
  assert.equal(fields.bodyOf({method:'POST',json:{a:1}}),'json');
  // plain() writes an undefined (the field goes) as null
  assert.deepEqual(plain(fields.bodyChanges({method:'POST',json:{a:1}},'form')),[['json',null],['form',[]]]);
  assert.deepEqual(plain(fields.bodyChanges({method:'POST'},'text')),[['text','']]);
  assert.deepEqual(plain(fields.bodyChanges({method:'POST',text:'x'},'none')),[['text',null]]);
  assert.deepEqual(plain(fields.methodChanges({method:'POST',json:{}},'GET')),[['method','GET'],['json',null]]);
  assert.deepEqual(plain(fields.methodChanges({method:'GET'},'PUT')),[['method','PUT']]);
  assert.equal(fields.isWrite({method:'DELETE'}),true);
  assert.equal(fields.isWrite({}),false,'no method is GET');
  // agents/src/plugins/http.rs protected(): a write, or any call with a connection or a file
  assert.equal(fields.asksApproval({method:'GET'}),false);
  assert.equal(fields.asksApproval({method:'GET',connection:'connection:p:api'}),true,'a read with a connection asks too');
  assert.equal(fields.asksApproval({method:'GET',file:{}}),true);
  assert.equal(fields.asksApproval({method:'PATCH'}),true);
  assert.deepEqual(plain(fields.bodyChanges({method:'POST'},'file','proj-1')),[['file',{project_id:'proj-1',path:'',sha256:''}]]);
  assert.deepEqual(plain(fields.methodChanges({method:'POST',file:{path:'a'}},'GET')),[['method','GET'],['file',null]],'a move to GET drops a file too');
});

test('query and form pairs, and Read page fields, as rows and back',()=>{
  assert.deepEqual(plain(fields.pairsOf([['q','cats'],['page','2']])),[{name:'q',value:'cats'},{name:'page',value:'2'}]);
  assert.deepEqual(plain(fields.pairsValue([{name:'q',value:'cats'},{name:'',value:''}])),[['q','cats']]);
  assert.equal(fields.pairsValue([{name:'',value:''}]),undefined,'no rows: the field goes');
  const rows=[{name:'title',selector:'h2',attribute:''},{name:'link',selector:'a',attribute:'href'},{name:'',selector:'x',attribute:''},{name:'nosel',selector:'',attribute:''},{name:'n'.repeat(65),selector:'b',attribute:''}];
  assert.deepEqual(plain(fields.fieldsValue(rows)),{title:{selector:'h2'},link:{selector:'a',attribute:'href'}},'no name, no selector or a name over 64 is left out (selection.rs)');
  assert.deepEqual(plain(fields.fieldRowsOf({title:{selector:'h2'},link:{selector:'a',attribute:'href'}})),rows.slice(0,2));
  assert.equal(Object.keys(fields.fieldsValue(Array.from({length:15},(_,i)=>({name:'f'+i,selector:'b',attribute:''})))).length,12,'at most 12 fields');
  assert.equal(fields.fieldsAllowed({selector:'article',format:'text'}),true);
  assert.equal(fields.fieldsAllowed({selector:'article'}),true,'text is the default format');
  assert.equal(fields.fieldsAllowed({selector:'article',format:'html'}),false);
  assert.equal(fields.fieldsAllowed({selector:'a',attribute:'href'}),false);
  assert.equal(fields.fieldsAllowed({}),false,'fields need a row selector');
});

test('an operation change keeps only the fields the new operation takes',()=>{
  assert.deepEqual(plain(fields.keepFields({url:'https://a.test',selector:'#b'},{properties:{selector:{}}})),{selector:'#b'});
  assert.deepEqual(plain(fields.keepFields({url:'x'},null)),{url:'x'},'without a schema nothing is dropped');
  // database_guard.rs input(): insert-many takes exactly connectionId "preconfigured", database, collection, documents
  const write=fields.keepFields({connectionId:'preconfigured',database:'shop',collection:'orders',filter:{a:1}},
    {properties:{connectionId:{},database:{},collection:{},documents:{}}},'mcp:mongodb-write/insert-many');
  assert.deepEqual(plain(write),{connectionId:'preconfigured',database:'shop',collection:'orders'});
  assert.equal(plain(fields.keepFields({database:'shop'},{properties:{database:{}}},'mcp:mongodb/find')).connectionId,'preconfigured','set even when the schema does not list it');
  assert.equal(plain(fields.keepFields({url:'x'},{properties:{url:{}}},'mcp:browser/agent_browser_open')).connectionId,undefined,'only MongoDB');
});

test('connections: listed from tools.get_settings, saved one at a time, never read back',async()=>{
  const calls=[];
  let answer={schema:{},values:{},user_settings:[{name:'TAVILY_API_KEY',set:true},{name:'connection:p1:billing',set:true},{name:'connection:p2:other',set:true}]};
  const api=load('src/api/engine/tools/connections.ts',{'../../client/cep':{callCep:async(method,params)=>{calls.push({method,params});return answer;}},
    '../../client/errors':load('src/api/client/errors.ts',{})},{URL});
  const list=plain(await api.listConnections());
  assert.deepEqual(list,[{ref:'connection:p1:billing',project:'p1',name:'billing',set:true},{ref:'connection:p2:other',project:'p2',name:'other',set:true}]);
  assert.deepEqual(plain(calls[0]),{method:'tools.get_settings',params:{kind:'plugin',name:'http-request'}});
  const key={origin:'https://api.example.com',kind:'bearer',methods:['GET','POST'],secret:'test-secret-123'};
  answer={user_settings:[{name:'connection:p1:new',set:true}]};
  await api.saveConnection('connection:p1:new',key);
  assert.deepEqual(plain(calls[1].params),{kind:'plugin',name:'http-request',patch:{user_settings:{'connection:p1:new':JSON.stringify(key)}}});
  answer={user_settings:[]};
  await assert.rejects(api.saveConnection('connection:p1:lost',key),/did not keep/);
  await assert.rejects(api.saveConnection('connection:bad name',key),/connection:<project id>:<name>/);
  await api.removeConnection('connection:p1:new');
  assert.equal(calls.at(-1).params.patch.user_settings['connection:p1:new'],'','an empty value removes it');
});

test('connections: the form says why the Engine would refuse a key (connection.rs key())',()=>{
  const api=load('src/api/engine/tools/connections.ts',{'../../client/cep':{callCep:async()=>({})},'../../client/errors':load('src/api/client/errors.ts',{})},{URL});
  const ok={origin:'https://api.example.com',kind:'bearer',methods:['GET'],secret:'abcdefgh'};
  assert.equal(api.connectionProblem(ok),null);
  assert.match(api.connectionProblem({...ok,origin:'https://api.example.com/'}),/origin only/);
  assert.match(api.connectionProblem({...ok,origin:'http://api.example.com'}),/HTTPS/);
  assert.match(api.connectionProblem({...ok,methods:[]}),/method/);
  assert.match(api.connectionProblem({...ok,secret:'short'}),/8 to 2048/);
  assert.match(api.connectionProblem({...ok,secret:'has space x'}),/printable/);
  assert.match(api.connectionProblem({...ok,secret:'abc{defgh'}),/printable/);
  assert.match(api.connectionProblem({...ok,kind:'basic',secret:'user:short'}),/user:password/);
  assert.equal(api.connectionProblem({...ok,kind:'basic',secret:'user:longenough'}),null);
  assert.match(api.connectionProblem({...ok,kind:'api_key_query'}),/query parameter/);
  assert.equal(api.connectionProblem({...ok,kind:'api_key_query',parameter:'api_key'}),null);
  assert.equal(api.connectionNameOk('billing-api_2'),true);
  assert.equal(api.connectionNameOk('has space'),false);
});
