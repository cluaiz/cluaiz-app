const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const icons=new Proxy({},{get:(_,name)=>name}), dir='src/features/automation/';
const kinds=load(dir+'model/kinds.ts',{'lucide-react':icons,'@cluaiz/ui/icon':icons});
const doc=load(dir+'model/flowDoc.ts',{yaml});
const slots=load(dir+'model/slots.ts',{yaml,'./flowDoc':doc});
const graph=load(dir+'model/flowGraph.ts',{'./kinds':kinds,'./flowDoc':doc,'./slots':slots,'./webNodes':load(dir+'model/webNodes.ts',{})});
const reach=load(dir+'model/reach.ts',{'./flowDoc':doc});
const hints=load(dir+'model/hints.ts',{'./flowDoc':doc,'./kinds':kinds,'./reach':reach});
const presets=load(dir+'model/presets.ts',{'./flowDoc':doc});
const notes=load(dir+'model/notes.ts',{'./flowDoc':doc});
const actions=load(dir+'studio/flowActions.ts',{yaml,'../model/hints':hints,'../model/flowDoc':doc,'../model/flowGraph':graph,'../model/kinds':kinds,'../model/presets':presets,'../model/notes':notes});
const plain=value=>JSON.parse(JSON.stringify(value));
const FLOW=`automation: cluaiz.automation/1
name: x
on:
  - manual: {}
steps:
  - id: read
    set: { a: 1 }
  - id: helper
    agent: Look into it
    tools: []
`;
const open=text=>{const {value}=doc.readFlow(text);return {text,value,g:graph.flowGraph(value)};};
const apply=(state,edit)=>open(doc.editFlow(state.text,'yaml',edit));
const card=(state,id)=>state.g.nodes.find(node=>node.id===id);
const inputs=(state,id)=>plain(Object.fromEntries(card(state,id).data.slots.map(slot=>[slot.id,slot.items.map(item=>item.detail)])));
const at=['steps',1];

test('each kind has the inputs the Engine reads: an agent four, an ask four, an approval one, others none',()=>{
  const names=kind=>plain((slots.SLOTS[kind]??[]).map(slot=>slot.id));
  assert.deepEqual(names('agent'),['model','tools','data','answer']);
  assert.deepEqual(names('ask'),['model','tools','data','answer'],'an ask step may call tools, up to 3 rounds');
  assert.deepEqual(names('approve'),['notify']);
  assert.deepEqual(names('set'),[]);
  const s=open(FLOW);
  assert.deepEqual(inputs(s,'helper'),{model:[],tools:[],data:[],answer:[]});
  assert.equal(card(s,'read').data.slots.length,0);
});

test('an input takes only its own kind of thing, writes the field the Engine reads, and gives it back when emptied',()=>{
  let s=open(FLOW);
  assert.equal(slots.fillSlot(s.value,at,'model',{type:'tool',ref:'mcp:a/b'}),null,'a tool is no model');
  assert.equal(slots.fillSlot(s.value,at,'tools',{type:'model',model:'m'}),null);
  s=apply(s,slots.fillSlot(s.value,at,'model',{type:'model',model:'groq/llama'}));
  s=apply(s,slots.fillSlot(s.value,at,'tools',{type:'tool',ref:'mcp:github/list'}));
  s=apply(s,slots.fillSlot(s.value,at,'tools',{type:'tool',ref:'skill:notes'}));
  assert.equal(slots.fillSlot(s.value,at,'tools',{type:'tool',ref:'skill:notes'}),null,'not twice');
  s=apply(s,slots.fillSlot(s.value,at,'data',{type:'data',name:'read',ref:'steps.read.output'}));
  s=apply(s,slots.fillSlot(s.value,at,'data',{type:'data',name:'read',ref:'trigger'}));
  s=apply(s,slots.fillSlot(s.value,at,'answer',{type:'answer',title:'Yes or no',schema:slots.ANSWER_SHAPES[0].schema}));
  const step=plain(s.value.steps[1]);
  assert.equal(step.model,'groq/llama');
  assert.deepEqual(step.tools,['mcp:github/list','skill:notes']);
  assert.deepEqual(step.with,{read:'${{ steps.read.output }}',read_2:'${{ trigger }}'});
  assert.deepEqual(inputs(s,'helper').data,['steps.read.output','trigger']);
  for(const [slot,index] of [['model',0],['tools',0],['data',1],['data',0],['answer',0]]) s=apply(s,slots.clearSlot(s.value,at,slot,index));
  assert.deepEqual(plain(s.value.steps[1]),{id:'helper',agent:'Look into it',tools:['skill:notes']});
});

test('a value written as text stays when another one is added beside it',()=>{
  const s=open(FLOW.replace('tools: []','tools: []\n    with: "${{ trigger }}"'));
  const made=apply(s,slots.fillSlot(s.value,at,'data',{type:'data',name:'read',ref:'steps.read.output'}));
  assert.deepEqual(plain(made.value.steps[1].with),{data:'${{ trigger }}',read:'${{ steps.read.output }}'});
});

test('the Data input offers only what the step can read',()=>{
  const s=open(FLOW+'  - id: later\n    set: { b: 1 }\n');
  const refs=plain(slots.dataChoices(hints.expressionHints(s.value,undefined,at)).map(item=>item.ref));
  assert.ok(refs.includes('steps.read.output')&&refs.includes('trigger')&&refs.includes('vars.a'));
  assert.ok(!refs.includes('vars.b'),'kept by a step after it');
  assert.ok(!refs.some(ref=>/later|^run|^now|status/.test(ref)),refs.join());
});

test('a new model step reads the step it is put after; the first one what the trigger brought; one kept apart nothing',()=>{
  const s=open(FLOW),value=()=>({id:'ask',ask:''});
  const plus=s.g.nodes.find(node=>node.id==='flow:add').data.at;
  assert.deepEqual(plain(apply(s,actions.addItem(plus,{trigger:false,value:value()},s.value,s.g)).value.steps[2].with),{helper:'${{ steps.helper.output }}'});
  const first=open(FLOW.replace('manual: {}','every: 1h'));
  assert.deepEqual(plain(apply(first,actions.addItem({list:['steps'],index:0},{trigger:false,value:value()},first.value,first.g)).value.steps[0].with),{trigger:'${{ trigger }}'});
  assert.equal(apply(s,actions.addItem({list:['steps'],index:0},{trigger:false,value:value()},s.value,s.g)).value.steps[0].with,undefined,'started by hand: nothing to read');
  assert.equal(apply(s,actions.addItem(actions.looseAt(s.value),{trigger:false,value:value()},s.value,s.g)).value.ui.cluaiz.loose[0][0].with,undefined);
});

test('the row under a card keeps its things apart, each input with its "+" while it takes more',()=>{
  const view=(many,count)=>({many,items:Array.from({length:count},()=>({title:'',detail:''}))});
  for(const list of [[view(false,0)],[view(false,1),view(true,0),view(true,0),view(false,0)],[view(false,1),view(true,4),view(true,3),view(false,1)]]){
    const places=slots.slotPlaces(list);
    const row=[...places.items.map(item=>[item.x-slots.SLOT.item/2,item.x+slots.SLOT.item/2]),...places.plus.map(item=>[item.x-slots.SLOT.plus/2,item.x+slots.SLOT.plus/2])].sort((a,b)=>a[0]-b[0]);
    row.forEach((box,index)=>{if(index) assert.ok(box[0]>=row[index-1][1]-0.01,'they do not cover each other');});
    assert.ok(row.at(-1)[1]<=places.width+0.01);
    assert.equal(places.plus.length,list.filter(slot=>slot.many||!slot.items.length).length);
  }
});

test('an input\'s "+" is no place for steps: a paste goes where a paste goes',()=>{
  const s=open(FLOW), target={list:['steps',1,'model'],index:0,slot:{step:'helper',id:'model'}};
  assert.deepEqual(plain(actions.insertPlace(target,undefined,s.value)),{list:['steps'],index:2});
});

test('the first step of a branch, a loop or error steps reads only what the Engine lets it read there',()=>{
  const s=open(FLOW.replace(/  - id: helper[\s\S]*$/,`  - id: judge
    if: true
    then: []
    on_error: []
  - id: loop
    each: "\${{ inputs.x }}"
    as: row
    do: []
`));
  const reads=(from,handle)=>{const at=actions.placeAfter(s.g,s.value,from,handle,{x:0,y:0}), made={trigger:false,value:{id:'q',ask:''}};
    const next=apply(s,actions.addItem(at,made,s.value,s.g)), step=next.g.nodes.find(node=>node.id==='q');
    return plain(doc.valueAt(next.value,step.data.path).with);};
  assert.deepEqual(reads('judge','then'),{read:'${{ steps.read.output }}'},'not the If step around it');
  assert.deepEqual(reads('judge','error'),{error:'${{ error }}'});
  assert.deepEqual(reads('loop','do'),{row:'${{ row }}'});
  assert.deepEqual(reads('read',null),{read:'${{ steps.read.output }}'});
});

test('what the App wrote into with follows the line, what the user wrote stays',()=>{
  const s=open(FLOW.replace(/steps:[\s\S]*$/,`steps:
  - id: a
    set: {}
  - id: b
    set: {}
  - id: q
    ask: ""
    with:
      b: \${{ steps.b.output }}
      mine: \${{ steps.b.output.text }}
`));
  const gone=apply(s,actions.removeNodes(s.g,s.value,['b']));
  assert.deepEqual(plain(gone.value.steps[1].with),{a:'${{ steps.a.output }}',mine:'${{ steps.b.output.text }}'});
  const alone=apply(gone,actions.removeNodes(gone.g,gone.value,['a']));
  assert.deepEqual(plain(alone.value.steps[0].with),{mine:'${{ steps.b.output.text }}'},'nothing before it: nothing to read');
  const line=s.g.edges.find(edge=>edge.source==='a'&&edge.target==='b');
  const pulled=apply(s,actions.followReads(actions.relink(s.g,line,s.value,'q')));
  assert.deepEqual(plain(pulled.value.steps.map(step=>step.id)),['a','q']);
  assert.equal(pulled.value.steps[1].with.a,'${{ steps.a.output }}');
  assert.ok(!('b' in pulled.value.steps[1].with));
});

test('changes in an input leave comments, aliases and hand-written values whole',()=>{
  const at=['steps',0], one=text=>open(`automation: cluaiz.automation/1\nname: x\nsteps:\n${text}`);
  const tools=one('  - id: h\n    agent: x\n    tools:\n      # reads only\n      - mcp:gh/list # safe\n      - mcp:gh/get\n');
  const more=apply(tools,slots.fillSlot(tools.value,at,'tools',{type:'tool',ref:'skill:n'})), less=apply(tools,slots.clearSlot(tools.value,at,'tools',1));
  assert.deepEqual(plain(more.value.steps[0].tools),['mcp:gh/list','mcp:gh/get','skill:n']);
  for (const text of [more.text,less.text]) { assert.match(text,/# reads only/); assert.match(text,/# safe/); }
  const text=one('  - id: h\n    agent: x\n    tools: mcp:a/b\n');
  assert.equal(text.g.nodes.find(node=>node.id==='h').data.slots.find(slot=>slot.id==='tools').items.length,1,'a tool written as a text is seen');
  assert.deepEqual(plain(apply(text,slots.fillSlot(text.value,at,'tools',{type:'tool',ref:'skill:n'})).value.steps[0].tools),['mcp:a/b','skill:n']);
  const alias=one('  - id: g\n    ask: one\n    with: &d { a: 1, b: 2 }\n  - id: h\n    ask: two\n    with: *d\n');
  const added=apply(alias,slots.fillSlot(alias.value,['steps',1],'data',{type:'data',name:'t',ref:'trigger'}));
  assert.deepEqual(plain(added.value.steps.map(step=>step.with)),[{a:1,b:2},{a:1,b:2,t:'${{ trigger }}'}],'only this step changes');
  assert.deepEqual(plain(apply(alias,slots.clearSlot(alias.value,['steps',1],'data',0)).value.steps.map(step=>step.with)),[{a:1,b:2},{b:2}]);
  const numbers=one('  - id: g\n    ask: one\n    with: { 1: a, 2: b }\n');
  assert.deepEqual(plain(apply(numbers,slots.clearSlot(numbers.value,at,'data',0)).value.steps[0].with),{2:'b'});
});
