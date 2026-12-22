const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const icons=new Proxy({},{get:(_,name)=>name});
const kinds=load('src/features/automation/model/kinds.ts',{'lucide-react':icons,'@cluaiz/ui/icon':icons});
const doc=load('src/features/automation/model/flowDoc.ts',{yaml});
const slots=load('src/features/automation/model/slots.ts',{yaml,'./flowDoc':doc});
const graph=load('src/features/automation/model/flowGraph.ts',{'./kinds':kinds,'./flowDoc':doc,'./slots':slots,'./webNodes':load('src/features/automation/model/webNodes.ts',{})});
const presets=load('src/features/automation/model/presets.ts',{'./flowDoc':doc});
const notes=load('src/features/automation/model/notes.ts',{'./flowDoc':doc});
const hints=load('src/features/automation/model/hints.ts',{'./flowDoc':doc,'./kinds':kinds,'./reach':load('src/features/automation/model/reach.ts',{'./flowDoc':doc})});
const actions=load('src/features/automation/studio/flowActions.ts',{yaml,'../model/hints':hints,'../model/flowDoc':doc,'../model/flowGraph':graph,'../model/kinds':kinds,'../model/presets':presets,'../model/notes':notes});
const ports=load('src/features/automation/nodes/ports.ts',{});
const plain=value=>JSON.parse(JSON.stringify(value));

/** A file with one step of the kind (its template, with branches or a body filled where it has them), then `after`;
 * with `last` the step is the last one and `after` is kept apart (not connected) */
function flowWith(kind,last=false){
  const step={id:'s',...structuredClone(kinds.STEP_KINDS[kind].template)};
  if(kind==='parallel')step.parallel={left:[],right:[]};
  if(kind==='switch')step.switch=[{name:'one',when:true,do:[]},{name:'two',when:true,do:[]}];
  const text=yaml.stringify({automation:'cluaiz.automation/1',name:'p',on:[{manual:{}}],steps:last?[step]:[step,{id:'after',set:{x:1}}],...(last&&{ui:{cluaiz:{loose:[[{id:'after',set:{x:1}}]]}}})});
  const {value}=doc.readFlow(text);
  return {value,g:graph.flowGraph(value)};
}
/** The outputs the canvas draws for a step, named as ports.ts names them */
const drawn=node=>{
  const names=node.data.outlets.map(outlet=>outlet.id==='do'?(node.data.kind==='each'?'each item':'each round'):outlet.id.startsWith('case-')?'cases':outlet.id.startsWith('branch-')?'branches':outlet.id);
  return [...new Set(names)];
};

test('ports.ts names every step kind and trigger the App draws',()=>{
  assert.deepEqual(plain(Object.keys(ports.STEP_PORTS).sort()),plain(Object.keys(kinds.STEP_KINDS).sort()));
  for(const kind of Object.keys(kinds.STEP_KINDS))assert.ok(ports.portsText(kind,false).length>=2,kind);
  for(const kind of Object.keys(kinds.TRIGGER_KINDS))assert.deepEqual(plain(ports.portsText(kind,true)),['No line goes in: this trigger starts the run.','One line goes out, to the first step.']);
});

test('the canvas draws for each kind exactly the lines ports.ts says',()=>{
  for(const kind of Object.keys(kinds.STEP_KINDS)){
    const want=ports.STEP_PORTS[kind],{g}=flowWith(kind,Boolean(want.ends)),node=g.nodes.find(item=>item.id==='s');
    const out=want.out.filter(name=>name!=='next');
    assert.deepEqual(plain(drawn(node)),plain(out),`${kind} outputs`);
    assert.equal(Boolean(node.data.ends),Boolean(want.ends),`${kind} ends the run`);
    assert.equal(Boolean(node.data.loops),Boolean(want.loops),`${kind} loops`);
    assert.deepEqual(plain(node.data.slots.map(slot=>slot.label)),plain(want.inputs??[]),`${kind} inputs`);
    if(want.ends)assert.ok(!g.edges.some(edge=>edge.source==='s'),`${kind} has no line out`);
  }
});

test('error steps add one "on error" output to any step',()=>{
  const text=yaml.stringify({automation:'cluaiz.automation/1',name:'p',on:[{manual:{}}],steps:[{id:'s',set:{x:1},on_error:[{id:'e',set:{y:1}}]}]});
  const {value}=doc.readFlow(text),node=graph.flowGraph(value).nodes.find(item=>item.id==='s');
  assert.deepEqual(plain(drawn(node)),['error']);
});

test('what can never be drawn is refused with a reason',()=>{
  const {value,g}=flowWith('set');
  assert.match(actions.link(g,value,'after','trigger:0',null).problem,/no line goes into it/,'into a trigger');
  for(const kind of ['return','fail']){
    const made=flowWith(kind,true);
    assert.ok(made.g.nodes.some(node=>node.id==='after'&&node.data.loose),'after is kept apart');
    assert.equal(actions.canConnect(made.g,made.value,'s','after',null),false,`out of ${kind}`);
  }
  const loop=flowWith('set');
  assert.equal(actions.canConnect(loop.g,loop.value,'after','s',null),false,'back to an earlier step closes a circle');
});
