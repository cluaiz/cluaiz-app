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
const actions=load('src/features/automation/studio/flowActions.ts',{yaml,'../model/hints':load('src/features/automation/model/hints.ts',{'./flowDoc':doc,'./kinds':kinds,'./reach':load('src/features/automation/model/reach.ts',{'./flowDoc':doc})}),'../model/flowDoc':doc,'../model/flowGraph':graph,'../model/kinds':kinds,'../model/presets':presets,'../model/notes':notes});
const plain=value=>JSON.parse(JSON.stringify(value));

const FLOW=`automation: cluaiz.automation/1
name: lines
on:
  - manual: {}
steps:
  - id: a
    set: { x: 1 }
  - id: b
    set: { y: 2 }
  - id: c
    set: { z: 3 }
`;
const open=text=>{const {value}=doc.readFlow(text);return {text,value,g:graph.flowGraph(value)};};
const apply=(state,edit)=>open(doc.editFlow(state.text,'yaml',edit));
const lines=g=>plain(g.edges.map(edge=>`${edge.source}>${edge.target}`).sort());
const find=(g,source,target)=>g.edges.find(edge=>edge.source===source&&edge.target===target);

test('every plain or branch line into a step can be removed; loop lines and needs lines say how they go',()=>{
  const s=open(FLOW);
  assert.deepEqual(plain(find(s.g,'a','b').unlink),['steps',1]);
  assert.deepEqual(plain(find(s.g,'trigger:0','a').unlink),['steps',0],'the line from the trigger too, as n8n');
  assert.equal(find(s.g,'c','flow:add').unlink,undefined,'the end "+" is no step');
  const branchy=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: [{ id: yes, set: {} }]\n    else: [{ id: no, set: {} }]\n  - id: after\n    set: {}\n`);
  assert.deepEqual(plain(find(branchy.g,'judge','yes').unlink),['steps',0,'then',0]);
  const looped=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: round\n    repeat: [{ id: inner, set: {} }]\n    until: true\n`);
  assert.equal(find(looped.g,'inner','round').unlink,undefined,'the line back to the loop is its shape, not a wait');
});

test('needs: [] draws the step from the start of its list and leaves the step above as an end',()=>{
  const s=open(FLOW.replace('  - id: b\n','  - id: b\n    needs: []\n'));
  assert.deepEqual(lines(s.g),['a>flow:add','b>c','c>flow:add','trigger:0>a','trigger:0>b'].sort());
});

test('a step a later step waits for is not drawn as an end of the list',()=>{
  const s=open(FLOW.replace('  - id: c\n','  - id: c\n    needs: [b, a]\n'));
  assert.deepEqual(lines(s.g),['a>b','a>c','b>c','c>flow:add','trigger:0>a'].sort());
});

test('connect writes needs, keeps the step above, and refuses circles and repeats; a line from a trigger or a branch moves the step',()=>{
  const s=open(FLOW);
  const made=apply(s,actions.connect(s.g,s.value,'a','c',null));
  assert.deepEqual(plain(made.value.steps[2].needs),['b','a']);
  assert.equal(actions.canConnect(made.g,made.value,'c','a',null),false,'c waits for a: a line back closes a circle');
  assert.equal(actions.canConnect(made.g,made.value,'c','b',null),false,'c waits for b');
  assert.equal(actions.canConnect(made.g,made.value,'a','c',null),false,'already waits');
  assert.equal(actions.connect(s.g,s.value,'a','b',null),null,'b already waits for the step above');
  assert.deepEqual(lines(apply(s,actions.connect(s.g,s.value,'trigger:0','b',null)).g),['a>flow:add','b>c','c>flow:add','trigger:0>a','trigger:0>b'].sort(),'from the trigger: b starts with the run');
  const branchy=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: [{ id: yes, set: {} }]\n  - id: after\n    set: {}\n  - id: last\n    set: {}\n`);
  const moved=apply(branchy,actions.connect(branchy.g,branchy.value,'yes','last',null));
  assert.deepEqual(plain(moved.value.steps),[{id:'judge',if:true,then:[{id:'yes',set:{}},{id:'last',set:{}}]},{id:'after',set:{}}],'a step of another list moves behind the one the line comes from');
  const then=apply(branchy,actions.connect(branchy.g,branchy.value,'judge','last','then'));
  assert.deepEqual(plain(then.value.steps[0].then),[{id:'yes',set:{}},{id:'last',needs:[],set:{}}],'from a branch output it starts with that branch');
  assert.ok(then.g.edges.some(edge=>edge.source==='judge'&&edge.sourceHandle==='then'&&edge.target==='last'),'and the line is drawn');
});

const BRANCHY=`automation: cluaiz.automation/1
name: x
on:
  - manual: {}
steps:
  - id: judge
    if: true
    then: [{ id: yes, set: {} }]
    else: [{ id: no, set: {} }]
  - id: after
    set: {} # keep me
  - id: rounds
    repeat: [{ id: inner, set: {} }]
    until: true
    max: 3
  - id: last
    needs: [rounds, after]
    set: {}
on_error:
  - id: alarm
    set: {}
`;

test('every output reaches every step a line can reach: each pair is drawn as asked or says why not, and never loses a step',()=>{
  const s=open(BRANCHY), ids=g=>g.nodes.filter(node=>node.type==='step').map(node=>node.id).sort();
  const refused={};
  for (const source of s.g.nodes.filter(node=>node.type!=='add')) {
    const handles=source.type==='step'&&source.data.outlets.length?source.data.outlets.map(outlet=>outlet.id):[null];
    for (const handle of handles) for (const target of s.g.nodes.filter(node=>node.type==='step')) {
      const made=actions.link(s.g,s.value,source.id,target.id,handle), what=`${source.id}/${handle}>${target.id}`;
      if (made.problem!==undefined) { assert.ok(made.problem.length>20,what); refused[what]=made.problem; continue; }
      const next=apply(s,made.edit);
      assert.ok(next.g.edges.some(edge=>edge.source===source.id&&edge.target===target.id&&(edge.sourceHandle??null)===handle),`${what} is drawn`);
      assert.deepEqual(ids(next.g),ids(s.g),`${what} keeps every step`);
      assert.ok(next.text.includes('# keep me'),`${what} keeps the comment`);
    }
  }
  const why=(what,text)=>assert.match(refused[what]??'(drawn)',text,what);
  why('last/null>judge',/close a circle/); why('yes/null>judge',/inside "judge"/); why('inner/null>rounds',/inside "rounds"/);
  why('yes/null>after',/already connected/); why('after/null>after',/cannot wait for itself/); why('rounds/done>after',/close a circle/);
  assert.match(actions.link(s.g,s.value,'after','trigger:0',null).problem,/no line goes into it/);
  assert.ok(Object.values(refused).every(reason=>/circle|inside|already connected|itself/.test(reason)),JSON.stringify(refused));
});

test('a line moves only the step and those after it; unrelated steps of the list stay, unnamed ones keep a name and their place',()=>{
  const s=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: []\n  - id: a\n    needs: []\n    set: {}\n  - needs: []\n    set: { own: 1 }\n  - id: b\n    needs: [a]\n    set: {}\nui:\n  cluaiz:\n    positions:\n      _2: { x: 8, y: 16 }\n`);
  const made=apply(s,actions.connect(s.g,s.value,'judge','a','else'));
  assert.deepEqual(plain(made.value.steps[0].else.map(step=>step.id)),['a','b']);
  assert.equal(made.value.steps.length,2,'the step that follows nothing stays');
  assert.deepEqual(plain(made.value.ui.cluaiz.positions),{[made.value.steps[1].id]:{x:8,y:16}});
});

test('a step moves into a branch not written yet of a later step of its list',()=>{
  const s=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: a\n    set: {}\n  - id: judge\n    needs: []\n    if: true\n    then: [{ id: yes, set: {} }]\n`);
  const made=apply(s,actions.connect(s.g,s.value,'judge','a','else'));
  assert.deepEqual(plain(made.value.steps),[{id:'judge',needs:[],if:true,then:[{id:'yes',set:{}}],else:[{id:'a',set:{}}]}]);
});

test('pulling the first step off a branch output onto the next one leaves the output on that one',()=>{
  const s=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: both\n    parallel:\n      p: [{ id: one, set: {} }]\n      q: [{ id: two, set: {} }]\n  - id: last\n    set: {}\n`);
  const made=apply(s,actions.relink(s.g,find(s.g,'both','one'),s.value,'last'));
  assert.ok(made.g.edges.some(edge=>edge.source==='both'&&edge.sourceHandle==='branch-p'&&edge.target==='last'));
  assert.deepEqual(plain(made.value.ui.cluaiz.loose),[[{id:'one',set:{}}]]);
});

test('a line from a chain kept apart is kept by the App: nothing else is joined, and it becomes a real line once a line reaches the chain',()=>{
  const s=open(LOOSE_CHAIN('[{ id: x, set: {} }, { id: y, set: {} }]')),made=actions.link(s.g,s.value,'y','c',null);
  assert.match(made.note,/nothing starts "y" yet/);
  const after=apply(s,made.edit);
  assert.deepEqual(plain(after.value.steps),plain(s.value.steps),'the Engine part is not touched');
  assert.deepEqual(plain(after.value.ui.cluaiz.lines),[{from:'y',to:'c'}]);
  assert.deepEqual(lines(after.g),[...lines(s.g),'y>c'].sort(),'one line more, none from the trigger');
  assert.equal(actions.canConnect(after.g,after.value,'y','c',null),false,'drawn already');
  const gone=apply(after,actions.removeEdge(after.g,find(after.g,'y','c'),after.value));
  assert.deepEqual(plain(gone.value),plain(s.value),'removing it gives the same automation back');
  assert.equal(actions.link(after.g,after.value,'c','x',null).problem!==undefined,true,'c -> x -> y -> c would be a circle');
  const awake=apply(after,actions.connect(after.g,after.value,'a','x',null));
  assert.equal(awake.value.ui.cluaiz?.lines,undefined);
  assert.deepEqual(lines(awake.g),['a>b','a>x','b>c','c>flow:add','trigger:0>a','x>y','y>c'].sort());
});

test('removing one of two branches that meet leaves the step behind the other one; a loop line says why it stays',()=>{
  const s=open(BRANCHY);
  const made=apply(s,actions.removeEdge(s.g,find(s.g,'no','after'),s.value));
  assert.deepEqual(plain(made.value.steps[0].then.map(step=>step.id)),['yes','after','rounds','last']);
  assert.ok(!find(made.g,'no','after')&&find(made.g,'yes','after'));
  const loop=find(s.g,'inner','rounds');
  assert.equal(actions.removeEdge(s.g,loop,s.value),null);
  assert.match(actions.lineProblem(s.g,loop),/the loop itself.*"rounds"/);
});

test('a step that waits for a branching step is drawn from the ends of its branches, for a loop from "done"',()=>{
  const s=open(BRANCHY), t=open(BRANCHY.replace('  - id: after\n','  - id: after\n    needs: [judge]\n'));
  assert.equal(find(s.g,'rounds','last').sourceHandle,'done');
  assert.ok(find(t.g,'yes','after')&&find(t.g,'no','after')&&!find(t.g,'judge','after'),JSON.stringify(lines(t.g)));
  const made=apply(t,actions.removeEdge(t.g,find(t.g,'no','after'),t.value));
  assert.ok(find(made.g,'yes','after')&&!find(made.g,'no','after'),'one of the two lines goes, the other stays');
  const failed=apply(s,actions.connect(s.g,s.value,'flow:failure','last',null));
  assert.deepEqual(plain(failed.value.on_error.map(step=>[step.id,step.needs])),[['alarm',null],['last',[]]].map(([id,needs])=>needs?[id,needs]:[id,undefined]).map(pair=>plain(pair)));
});

test('a pulled line end goes to another step as one change, also to a step after the one it left',()=>{
  const s=open(FLOW.replace('  - id: b\n','  - '));
  const b=s.g.nodes.find(node=>node.type==='step'&&node.data.path[1]===1).id;
  const made=apply(s,actions.relink(s.g,find(s.g,'a',b),s.value,'c'));
  assert.deepEqual(plain(made.value.steps),[{id:'a',set:{x:1}},{id:'c',set:{z:3}}]);
  assert.equal(made.value.ui.cluaiz.loose.length,1); assert.deepEqual(plain(made.value.ui.cluaiz.loose[0][0].set),{y:2});
  const t=open(BRANCHY), split=apply(t,actions.relink(t.g,find(t.g,'yes','after'),t.value,'no'));
  assert.ok(find(split.g,'yes','no')&&!find(split.g,'yes','after'),JSON.stringify(lines(split.g)));
});

test('removing one line changes only that wait; removing and drawing it again gives back the same file',()=>{
  const s=open(FLOW);
  const made=apply(s,actions.connect(s.g,s.value,'a','c',null));
  const less=apply(made,actions.removeEdge(made.g,find(made.g,'a','c'),made.value));
  assert.equal(less.text,s.text,'c waits for b only, which the file says by saying nothing');
  const cut=apply(s,actions.removeEdge(s.g,find(s.g,'a','b'),s.value));
  assert.deepEqual(plain(cut.value.steps.map(step=>step.id)),['a'],'b and c, after the removed line, leave the flow');
  assert.deepEqual(plain(cut.value.ui.cluaiz.loose),[[{id:'b',set:{y:2}},{id:'c',set:{z:3}}]],'they wait apart as one chain, in the order they ran');
  assert.deepEqual(lines(cut.g),['a>flow:add','b>c','trigger:0>a'].sort(),'no line reaches b: the run never gets there');
  assert.ok(cut.g.nodes.find(node=>node.id==='b').data.loose);
  assert.equal(actions.canConnect(cut.g,cut.value,'c','b',null),false,'a line inside the chain to its own start would close a circle');
  const back=apply(cut,actions.connect(cut.g,cut.value,'a','b',null));
  assert.equal(back.text.replace(/ui:[\s\S]*$/,''),s.text,'drawing a -> b again gives the same steps back');
  assert.equal(back.value.ui?.cluaiz?.loose,undefined,'and the chain kept apart is gone');
  const both=open(FLOW.replace('  - id: c\n','  - id: c\n    needs: [a]\n'));
  const none=apply(both,actions.removeEdge(both.g,find(both.g,'a','c'),both.value));
  assert.deepEqual(plain(none.value.steps.map(step=>step.id)),['a','b']);
  assert.ok(none.g.nodes.find(node=>node.id==='c').data.loose&&!none.g.edges.some(edge=>edge.target==='c'),'the last need removed: c is unconnected, no line comes to it from b or from the trigger');
  assert.equal(find(none.g,'b','c'),undefined);
});

test('a line let go on empty canvas adds a step at the end of the list that waits for its source; nothing else changes',()=>{
  const s=open(FLOW);
  const item=id=>({trigger:false,value:{id,set:{}}});
  const fromA=actions.placeAfter(s.g,s.value,'a',null,{x:8,y:16});
  assert.deepEqual(plain(fromA),{list:['steps'],index:3,after:'a',pin:{x:8,y:16}});
  const made=apply(s,actions.addItem(fromA,item('n'),s.value,s.g));
  assert.deepEqual(plain(made.value.steps[3]),{id:'n',needs:['a'],set:{}});
  assert.deepEqual(plain(made.value.steps.slice(0,3)),plain(s.value.steps),'the other steps are as they were');
  assert.deepEqual(lines(made.g),['a>b','a>n','b>c','c>flow:add','n>flow:add','trigger:0>a'].sort());
  const fromC=apply(s,actions.addItem(actions.placeAfter(s.g,s.value,'c',null,{x:0,y:0}),item('n'),s.value,s.g));
  assert.equal(fromC.value.steps[3].needs,undefined,'after the last step it waits for the step above, as with no needs');
  const fromTrigger=apply(s,actions.addItem(actions.placeAfter(s.g,s.value,'trigger:0',null,{x:0,y:0}),item('n'),s.value,s.g));
  assert.deepEqual(plain(fromTrigger.value.steps[3].needs),[],'from the trigger it starts with the run');
  assert.ok(lines(fromTrigger.g).includes('trigger:0>n'));
  assert.equal(actions.placeAfter(s.g,s.value,'a','then',{x:0,y:0}),null,'a step has no then output');
  const unnamed=open(FLOW.replace('  - id: a\n    set: { x: 1 }\n','  - set: { x: 1 }\n'));
  const source=unnamed.g.nodes.find(node=>node.type==='step'&&node.data.path[1]===0).id;
  const named=apply(unnamed,actions.addItem(actions.placeAfter(unnamed.g,unnamed.value,source,null,{x:0,y:0}),item('n'),unnamed.value,unnamed.g));
  assert.equal(typeof named.value.steps[0].id,'string','a step without an id gets one to be waited for');
  assert.deepEqual(plain(named.value.steps[3].needs),[named.value.steps[0].id]);
});

test('a laid-out node is moved down off a node placed by hand; placed nodes stay; the ones below make room in turn',()=>{
  const layout=load('src/features/automation/model/layout.ts',{'elkjs/lib/elk.bundled.js':class{},'./slots':slots});
  const size={width:272,height:76};
  const sizes={b:size,c:size,d:size,far:size};
  const places={b:{x:80,y:392},c:{x:96,y:400},d:{x:96,y:540},far:{x:800,y:400}};
  const out=plain(layout.clearOf(places,new Set(['b']),sizes));
  assert.deepEqual(out.b,{x:80,y:392},'the placed node stays');
  assert.deepEqual(out.far,{x:800,y:400},'a node that covers nothing stays');
  assert.deepEqual(out.c,{x:96,y:536},'c goes under b with room (392 + 76 + 64 = 532, up to the grid: 536)');
  assert.deepEqual(out.d,{x:96,y:680},'d, now under c, goes below it in turn (536 + 76 + 64 = 676 -> 680)');
  const overlap=(a,b)=>a.x<b.x+272&&b.x<a.x+272&&a.y<b.y+76&&b.y<a.y+76;
  const ids=Object.keys(out);
  assert.ok(ids.every(a=>ids.every(b=>a===b||!overlap(out[a],out[b]))),'no two nodes overlap');
  assert.deepEqual(plain(layout.clearOf({x1:{x:0,y:0},x2:{x:0,y:0}},new Set(['x1','x2']),{x1:size,x2:size})),{x1:{x:0,y:0},x2:{x:0,y:0}},'two placed nodes may overlap: the owner put them there');
});

test('a node without a place of its own stands from the node before it; the start card from the node after it',()=>{
  const layout=load('src/features/automation/model/layout.ts',{'elkjs/lib/elk.bundled.js':class{},'./slots':slots});
  const node=(id,type='step')=>({id,type}),edge=(source,target,kind='next')=>({id:source+target,source,target,kind});
  const graph={nodes:[node('s','start'),node('a'),node('b'),node('c'),node('body')],edges:[edge('s','a'),edge('a','b'),edge('b','c'),edge('b','body'),edge('body','b','loop')]};
  const laid={s:{x:0,y:200},a:{x:176,y:200},b:{x:352,y:200},c:{x:528,y:240},body:{x:528,y:0}};
  assert.deepEqual(plain(layout.aroundPinned(graph,laid,{})),laid,'nothing placed: the layout as it is');
  const out=plain(layout.aroundPinned(graph,laid,{a:{x:1000,y:0}}));
  assert.deepEqual(out,{s:{x:824,y:0},a:{x:1000,y:0},b:{x:1176,y:0},c:{x:1352,y:40},body:{x:1352,y:-200}});
  assert.deepEqual(plain(layout.aroundPinned(graph,laid,{a:{x:1000,y:0},c:{x:5,y:5}})).c,{x:5,y:5},'a placed node stays');
});

test('steps named start, add and failure are cards of their own',()=>{
  const s=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: start\n    set: { x: 1 }\n  - id: add\n    set: { y: 2 }\n  - id: failure\n    set: { z: 3 }\non_error:\n  - id: tell\n    set: { z: 3 }\n`);
  const ids=plain(s.g.nodes.map(node=>node.id));
  assert.equal(new Set(ids).size,ids.length,'no id twice: '+ids);
  assert.deepEqual(ids.filter(id=>['start','add','failure'].includes(id)),['start','add','failure']);
});

test('copy and paste: new ids, lines and steps.<id> references inside the group follow them, lines to steps outside are left out',()=>{
  const s=open(FLOW.replace('  - id: c\n    set: { z: 3 }\n','  - id: c\n    needs: [b, a]\n    set: { z: "${{ steps.b.output }} ${{ steps.a.output }} ${{ steps.bb.output }}" }\n'));
  const text=actions.copyText(s.g,s.value,['c','b','trigger:0']);
  const copied=doc.readFlow(text).value;
  assert.deepEqual(plain(copied.steps.map(step=>step.id)),['b','c'],'file order, whatever order they were picked in');
  assert.equal(copied.on.length,1,'the trigger comes too');
  const pasted=actions.pasteEdit(text,s.value,{list:['steps'],index:3});
  const after=apply(s,pasted.edit);
  assert.deepEqual(plain(after.value.steps.map(step=>step.id)),['a','b','c','b_2','c_2']);
  assert.equal(pasted.first,'b_2');
  assert.deepEqual(plain(pasted.ids),['b_2','c_2','trigger:1'],'every pasted card is picked, not only the first');
  assert.deepEqual(plain(after.value.steps[4].needs),['b_2'],'b stays (copied), a goes (not copied)');
  assert.equal(after.value.steps[4].set.z,'${{ steps.b_2.output }} ${{ steps.a.output }} ${{ steps.bb.output }}','only references to copied steps change');
  assert.equal(after.value.on.length,2);
  assert.deepEqual(plain(after.value.steps.slice(0,3)),plain(s.value.steps),'the steps already there are untouched');
  const alone=apply(s,actions.pasteEdit(actions.copyText(s.g,s.value,['c']),s.value,{list:['steps'],index:3}).edit);
  assert.equal(alone.value.steps[3].needs,undefined,'every line went outside the group: it waits for the step above');
  assert.equal(actions.pasteEdit('hello',s.value,{list:['steps'],index:0}),null,'text that holds no steps is not pasted');
  const bare=apply(s,actions.pasteEdit('- id: x\n  set: {}\n',s.value,{list:['steps'],index:0}).edit);
  assert.equal(bare.value.steps[0].id,'x','a bare list of steps is read too');
  assert.deepEqual(plain(actions.placeAfterAll(s.g,['a','b'])),{list:['steps'],index:2},'Ctrl+D puts copies after the last picked step');
});

test('pasting between two steps keeps the wait of the step after them, so no line already drawn changes',()=>{
  const s=open(FLOW);
  const after=apply(s,actions.pasteEdit(actions.copyText(s.g,s.value,['a']),s.value,{list:['steps'],index:2}).edit);
  assert.deepEqual(plain(after.value.steps.map(step=>step.id)),['a','b','a_2','c']);
  assert.deepEqual(plain(after.value.steps[3].needs),['b'],'c still waits for b');
  assert.ok(['a>b','b>c','b>a_2'].every(line=>lines(after.g).includes(line)),JSON.stringify(lines(after.g)));
  const first=apply(s,actions.pasteEdit(actions.copyText(s.g,s.value,['b']),s.value,{list:['steps'],index:0}).edit);
  assert.deepEqual(plain(first.value.steps[1].needs),[],'a, first before, still starts with the run');
  const end=apply(s,actions.pasteEdit(actions.copyText(s.g,s.value,['a']),s.value,{list:['steps'],index:3}).edit);
  assert.deepEqual(plain(end.value.steps.slice(0,3)),plain(s.value.steps),'at the end nothing else is written');
});

test('arrow keys walk the lines as n8n for a left-to-right flow: left and right to the node before and after, up and down through siblings; Shift reaches all',()=>{
  const traverse=load('src/features/automation/model/traverse.ts',{});
  const s=open(FLOW.replace('  - id: c\n','  - id: c\n    needs: [a]\n'));
  const places={a:{x:0,y:0},b:{x:200,y:-100},c:{x:200,y:100}};
  assert.equal(traverse.arrowTarget(s.g,places,'a','ArrowLeft'),'trigger:0');
  assert.equal(traverse.arrowTarget(s.g,places,'a','ArrowRight'),'b','the first node after');
  assert.equal(traverse.arrowTarget(s.g,places,'b','ArrowDown'),'c','b and c both follow a');
  assert.equal(traverse.arrowTarget(s.g,places,'c','ArrowDown'),'b','round the end');
  assert.equal(traverse.arrowTarget(s.g,places,'b','ArrowUp'),'c');
  assert.equal(traverse.arrowTarget(s.g,places,'b','ArrowRight'),null,'the end "+" is not a node to select');
  assert.deepEqual(plain(traverse.reach(s.g,'a','ArrowRight').sort()),['a','b','c']);
  assert.deepEqual(plain(traverse.reach(s.g,'c','ArrowLeft').sort()),['a','c','trigger:0']);
});

test('rename changes the id, every needs entry, every steps.<id> and the moved place; bad or used names are refused',()=>{
  const text=FLOW.replace('  - id: c\n    set: { z: 3 }\n','  - id: c\n    needs: [b, a]\n    # keep me\n    set: { z: "${{ steps.b.output }} ${{ steps.bb.output }}" }\n')+'ui:\n  cluaiz:\n    positions:\n      b: { x: 8, y: 16 }\n';
  const s=open(text);
  const b=s.g.nodes.find(node=>node.id==='b');
  assert.equal(actions.renameProblem(b,s.value,'9x'),'Use letters, digits and _, starting with a letter (at most 64)');
  assert.equal(actions.renameProblem(b,s.value,'a'),'Another step or trigger is called a');
  assert.equal(actions.renameProblem(b,s.value,'b'),null,'its own name is fine');
  const after=apply(s,actions.rename(b,s.value,'fetch'));
  assert.deepEqual(plain(after.value.steps.map(step=>step.id)),['a','fetch','c']);
  assert.deepEqual(plain(after.value.steps[2].needs),['fetch','a']);
  assert.equal(after.value.steps[2].set.z,'${{ steps.fetch.output }} ${{ steps.bb.output }}');
  assert.deepEqual(plain(after.value.ui.cluaiz.positions),{fetch:{x:8,y:16}});
  assert.ok(after.text.includes('# keep me'),'comments stay');
  assert.deepEqual(lines(after.g),lines(s.g).map(line=>line.replace(/\bb\b/g,'fetch')).sort(),'the same lines, under the new name');
  const trigger=apply(s,actions.rename(s.g.nodes.find(node=>node.id==='trigger:0'),s.value,'start_here'));
  assert.equal(trigger.value.on[0].id,'start_here');
});

test('a step let go away from every output waits apart and does not run; a line to it brings it in, from a plain or a branch output',()=>{
  const s=open(FLOW);
  const apart=apply(s,actions.addItem(actions.looseAt(s.value),{trigger:false,value:{id:'n',set:{}}},s.value,s.g));
  assert.deepEqual(plain(apart.value.steps),plain(s.value.steps),'the flow the Engine runs is unchanged');
  assert.deepEqual(plain(apart.value.ui.cluaiz.loose),[[{id:'n',set:{}}]]);
  assert.ok(!apart.g.edges.some(edge=>edge.target==='n'||edge.source==='n'),'no line in or out');
  const second=apply(apart,actions.addItem(actions.looseAt(apart.value),{trigger:false,value:{id:'m',set:{}}},apart.value,apart.g));
  assert.equal(second.value.ui.cluaiz.loose.length,2,'each let-go step is a chain of its own');
  const joined=apply(second,actions.connect(second.g,second.value,'b','m',null));
  assert.deepEqual(plain(joined.value.steps[3]),{id:'m',needs:['b'],set:{}},'after b: at the end of the list, waiting for b');
  assert.deepEqual(plain(joined.value.ui.cluaiz.loose),[[{id:'n',set:{}}]],'the other chain stays apart');
  const branchy=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: [{ id: yes, set: {} }]\n  - id: after\n    set: {}\nui:\n  cluaiz:\n    loose:\n      - [{ id: n, set: {} }, { id: n2, set: {} }]\n`);
  assert.equal(actions.canConnect(branchy.g,branchy.value,'judge','n','then'),true,'a branch output may reach a chain kept apart');
  const into=apply(branchy,actions.connect(branchy.g,branchy.value,'judge','n','then'));
  assert.deepEqual(plain(into.value.steps[0].then),[{id:'yes',set:{}},{id:'n',needs:[],set:{}},{id:'n2',set:{}}],'n starts with the then branch, n2 after it');
  assert.equal(into.value.ui.cluaiz.loose,undefined);
  assert.ok(lines(into.g).includes('judge>n')&&lines(into.g).includes('n>n2'));
  const fromThen=actions.placeAfter(branchy.g,branchy.value,'judge','then',{x:0,y:0});
  assert.deepEqual(plain(fromThen),{list:['steps',0,'then'],index:1,after:'judge',handle:'then',pin:{x:0,y:0}},'a line from then let go on empty canvas adds to then');
});

test('removing a line into a step without an id writes one, keeps its place, and no step left waits for the steps that left',()=>{
  const s=open(FLOW.replace('  - id: b\n    set: { y: 2 }\n','  - set: { y: 2 }\n').replace('  - id: c\n','  - id: c\n    needs: [a]\n')+'ui:\n  cluaiz:\n    positions:\n      _1: { x: 8, y: 16 }\n');
  const into=s.g.edges.find(edge=>edge.source==='a'&&edge.unlink&&plain(edge.unlink).join('/')==='steps/1');
  const cut=apply(s,actions.removeEdge(s.g,into,s.value));
  const chain=cut.value.ui.cluaiz.loose[0];
  assert.equal(typeof chain[0].id,'string');
  assert.deepEqual(plain(cut.value.ui.cluaiz.positions[chain[0].id]),{x:8,y:16},'the card stays where it was');
  assert.equal(chain.length,1,'c waits for a, not for b: it stays in the flow');
  assert.deepEqual(plain(cut.value.steps[1]),{id:'c',needs:['a'],set:{z:3}});
  assert.ok(find(cut.g,'a','c'),'and its line stays drawn');
});

const addPreset=(state,preset,at)=>{
  const made=actions.paletteValue({type:'preset',preset},state.value);
  return apply(state,actions.addItem(at,made,state.value,state.g));
};

test('a preset of several steps goes in as a row: fresh ids, its references follow them, the step before is what it reads',()=>{
  const s=open(FLOW.replace('id: c','id: files'));
  const folder=presets.SOURCE_PRESETS.find(item=>item.key==='source:read_folder');
  const after=addPreset(s,folder,{list:['steps'],index:3,after:'files'});
  const steps=plain(after.value.steps);
  assert.deepEqual(steps.map(step=>step.id),['a','b','files','folder','files_2','read_files']);
  assert.equal(steps[4].call,'fs.list');
  assert.equal(steps[5].each.expr.filter[0].var,'steps.files_2.output.items','the reference follows the renamed step, not the old one');
  assert.equal(steps[5].do[0].id,'read','inner ids are fresh too');
  for(const line of ['files>folder','folder>files_2','files_2>read_files','read_files>read'])assert.ok(lines(after.g).includes(line),line);
  const sort=presets.DATA_PRESETS.find(item=>item.key==='data:sort');
  const sorted=addPreset(s,sort,{list:['steps'],index:1,after:'a'});
  assert.equal(plain(sorted.value.steps)[1].set.result.expr.sort[0].var,'steps.a.output','a data step reads the step it joins after');
  const first=addPreset(s,sort,{list:['steps'],index:0});
  assert.equal(plain(first.value.steps)[0].set.result.expr.sort[0].var,'trigger','at the start it reads the trigger');
});

test('copied notes come along with the cards, or alone, each with a new id and off the one it was copied from',()=>{
  const s=open(FLOW+'ui:\n  cluaiz:\n    notes:\n      - { id: n1, text: one, x: 0, y: 0, width: 240, height: 160, color: 3 }\n');
  const both=actions.copyText(s.g,s.value,['a','note:n1']);
  const read=plain(doc.readFlow(both).value);
  assert.deepEqual([read.steps.length,read.ui.cluaiz.notes[0].text],[1,'one']);
  const pasted=apply(s,actions.pasteEdit(both,s.value,{list:['steps'],index:3}).edit);
  assert.equal(pasted.value.steps.length,4);
  assert.deepEqual(plain(pasted.value.ui.cluaiz.notes),[{id:'n1',text:'one',x:0,y:0,width:240,height:160,color:3},{id:'n2',text:'one',x:40,y:40,width:240,height:160,color:3}]);
  const alone=actions.pasteEdit(actions.copyText(s.g,s.value,['note:n1']),pasted.value,{list:['steps'],index:4});
  const last=apply(pasted,alone.edit);
  assert.equal(last.value.steps.length,4,'a note alone adds no step');
  assert.deepEqual(plain(last.value.ui.cluaiz.notes[2]),{id:'n3',text:'one',x:80,y:80,width:240,height:160,color:3});
});

test('a group keeps its description; an empty one is not written',()=>{
  const s=open(FLOW);
  const made=apply(s,actions.addGroup(s.value,'G',['a','b'],undefined,'Reads the order'));
  assert.equal(actions.groupsOf(made.value)[0].description,'Reads the order');
  const closed=apply(made,actions.changeGroup(made.value,0,{collapsed:true}));
  assert.equal(actions.groupsOf(closed.value)[0].description,'Reads the order','closing keeps it');
  const none=apply(closed,actions.changeGroup(closed.value,0,{description:''}));
  assert.equal('description' in plain(none.value.ui.cluaiz.groups[0]),false);
});

test('a data preset after a step with no id writes that id once and reads it',()=>{
  const s=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - set: { x: 1 }\n  - set: { y: 2 }\n`);
  const count=presets.DATA_PRESETS.find(item=>item.key==='data:count');
  const after=addPreset(s,count,{list:['steps'],index:2,after:s.g.nodes.find(node=>node.type==='step'&&node.data.path[1]===0).id});
  const steps=plain(after.value.steps);
  assert.equal(steps[0].id,'set');
  assert.equal(steps[1].id,undefined,'the step between keeps no id');
  assert.equal(steps[2].set.result.expr.size.var,'steps.set.output');
  assert.deepEqual(steps[2].needs,['set'],'joined from the first step, it waits for it');
});

test('another automation is a run step named after it',()=>{
  const s=open(FLOW);
  const after=addPreset(s,presets.automationPreset('weekly-report','Sends the report'),{list:['steps'],index:3});
  assert.deepEqual(plain(after.value.steps)[3],{id:'weekly_report',run:'weekly-report'});
});

const LOOSE_CHAIN=chain=>FLOW+`ui:\n  cluaiz:\n    loose:\n      - ${chain}\n`;
const drawnAt=g=>Object.fromEntries(g.nodes.map((node,index)=>[node.id,{x:index*160,y:80}]));

test('a step that waits for a later one of its list moves behind it: no circle is written, apart or in a branch',()=>{
  const s=open(FLOW.replace('  - id: b\n','  - id: b\n    needs: []\n').replace('  - id: a\n','  - id: a\n    needs: [b]\n'));
  const apart=apply(s,actions.removeEdge(s.g,find(s.g,'trigger:0','b'),s.value));
  assert.deepEqual(plain(apart.value.ui.cluaiz.loose),[[{id:'b',set:{y:2}},{id:'a',needs:['b'],set:{x:1}},{id:'c',needs:['b'],set:{z:3}}]],'c waited for b, the step above it, and says so now that a is above it');
  assert.deepEqual(lines(apart.g),['b>a','b>c','trigger:0>flow:add'].sort());
  const t=open(`automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: []\n  - id: a\n    needs: [l]\n    set: {}\n  - id: l\n    needs: []\n    set: {}\n`);
  const moved=apply(t,actions.connect(t.g,t.value,'judge','l','then'));
  assert.deepEqual(plain(moved.value.steps[0].then.map(step=>[step.id,step.needs??null])),[['l',null],['a',['l']]]);
});

test('a step taken out of a chain kept apart into the run keeps its line from the step before it',()=>{
  const s=open(LOOSE_CHAIN('[{ id: x, set: {} }, { id: y, set: {} }]'));
  const made=actions.link(s.g,s.value,'a','y',null),after=apply(s,made.edit);
  assert.equal(made.note,undefined,'no line went, so nothing is said');
  assert.ok(find(after.g,'a','y')&&find(after.g,'x','y')&&find(after.g,'x','y').kept);
});

test('a step taken out of the run leaves alone a step that waits for another one too; the line between them is kept',()=>{
  const s=open(FLOW.replace('  - id: b\n','  - id: b\n    needs: []\n').replace('  - id: c\n','  - id: c\n    needs: [a, b]\n'));
  const cut=apply(s,actions.removeEdge(s.g,find(s.g,'trigger:0','b'),s.value));
  assert.deepEqual(plain(cut.value.steps.map(step=>[step.id,step.needs??null])),[['a',null],['c',['a']]]);
  assert.deepEqual(lines(cut.g),['a>c','b>c','c>flow:add','trigger:0>a'].sort());
  const back=apply(cut,actions.connect(cut.g,cut.value,'trigger:0','b',null));
  assert.deepEqual(lines(back.g),lines(s.g));
});

test('only the ends of the list lead to its "+", and a step put there waits for each of them',()=>{
  const s=open(FLOW.replace('  - id: b\n','  - id: b\n    needs: [c]\n').replace('  - id: c\n','  - id: c\n    needs: [a]\n'));
  assert.deepEqual(lines(s.g),['a>c','b>flow:add','c>b','trigger:0>a'].sort(),'c is written last, but b waits for it');
  const plus=s.g.nodes.find(node=>node.id==='flow:add').data.at;
  const added=apply(s,actions.addItem(plus,{trigger:false,value:{id:'d',set:{}}},s.value,s.g));
  assert.deepEqual(plain(added.value.steps[3]),{id:'d',needs:['b'],set:{}});
  const two=open(FLOW.replace('  - id: b\n','  - id: b\n    needs: []\n')),more=apply(two,actions.addItem(two.g.nodes.find(node=>node.id==='flow:add').data.at,{trigger:false,value:{id:'d',set:{}}},two.value,two.g));
  assert.deepEqual(plain(more.value.steps[3].needs).sort(),['a','c']);
});

test('return and fail end the run: no output, no line to the "+"; with a when they can be passed',()=>{
  const s=open(FLOW+'  - id: stop\n    fail: no\n');
  assert.ok(s.g.nodes.find(node=>node.id==='stop').data.ends);
  assert.ok(!s.g.nodes.some(node=>node.id==='flow:add'));
  assert.match(actions.link(s.g,s.value,'stop','a',null).problem,/ends the run/);
  const t=open(FLOW+'  - id: stop\n    when: false\n    fail: no\n');
  assert.ok(find(t.g,'stop','flow:add'));
  const u=open('automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: [{ id: bad, fail: no }]\n    else: [{ id: ok, set: {} }]\n  - id: after\n    set: {}\n');
  assert.ok(find(u.g,'ok','after')&&!find(u.g,'bad','after'));
});

test('a card taken apart stays where it is drawn, also without an id and out of a chain already apart; who left the run is told',()=>{
  const s=open('automation: cluaiz.automation/1\nname: x\nsteps:\n  - set: { p: 1 }\n  - set: { q: 1 }\n  - set: { r: 1 }\n');
  const places=drawnAt(s.g);let told=null;
  const cut=apply(s,actions.stayPut(s.g,places,actions.removeEdge(s.g,find(s.g,'_0','_1'),s.value),titles=>{told=titles;}));
  assert.deepEqual(plain(cut.value.ui.cluaiz.positions),{set:places._1,set_2:places._2});
  assert.equal(told.length,2);
  assert.match(actions.apartNote(['a','b','c','d']),/"a", "b", "c" and 1 more are not connected now/);
  const t=open(LOOSE_CHAIN('[{ id: x, set: {} }, { id: y, set: {} }]')),at=drawnAt(t.g);
  const split=apply(t,actions.stayPut(t.g,at,actions.removeEdge(t.g,find(t.g,'x','y'),t.value),titles=>{told=titles;}));
  assert.deepEqual(plain(split.value.ui.cluaiz.positions),{y:at.y});
  assert.equal(told.length,0,'y did not run before either');
});

test('a container that gets a name takes the places and groups of the unnamed steps inside it along',()=>{
  const s=open(`automation: cluaiz.automation/1
name: x
steps:
  - id: a
    set: {}
  - if: true
    then:
      - set: { q: 1 }
ui:
  cluaiz:
    positions:
      _1.then.0: { x: 500, y: 400 }
    groups:
      - name: G
        nodes: [_1.then.0]
`);
  const cut=apply(s,actions.stayPut(s.g,{},actions.removeEdge(s.g,find(s.g,'a','_1'),s.value))),kept=cut.value.ui.cluaiz;
  assert.ok(cut.g.nodes.some(node=>node.id==='if.then.0'));
  assert.deepEqual(plain(kept.positions),{'if.then.0':{x:500,y:400}});
  assert.deepEqual(plain(kept.groups[0].nodes),['if.then.0']);
});

test('the failure card stays when its only step is taken away, and takes that step back; a step inside a branch is told the truth about its container',()=>{
  const s=open(FLOW+'on_error:\n  - id: tell\n    set: {}\n');
  const cut=apply(s,actions.removeEdge(s.g,find(s.g,'flow:failure','tell'),s.value));
  assert.ok(cut.g.nodes.some(node=>node.id==='flow:failure'));
  const back=apply(cut,actions.connect(cut.g,cut.value,'flow:failure','tell',null));
  assert.deepEqual(plain(back.value.on_error),[{id:'tell',set:{}}]);
  const t=open('automation: cluaiz.automation/1\nname: x\nsteps:\n  - id: judge\n    if: true\n    then: [{ id: yes, set: {} }]\n');
  assert.match(actions.link(t.g,t.value,'yes','judge',null).problem,/cannot run after it/);
});

test('a pulled line tells what else changed',()=>{
  const s=open(FLOW);let apart=[];
  const made=apply(s,actions.stayPut(s.g,{},actions.relink(s.g,find(s.g,'a','b'),s.value,'c'),titles=>{apart=titles;}));
  assert.ok(find(made.g,'a','c'));
  assert.deepEqual(plain(apart),['b']);
});

const KEPT=`automation: cluaiz.automation/1
name: x
on:
  - manual: {}
steps:
  - id: a
    set: {}
  - id: x
    set: {}
ui:
  cluaiz:
    loose:
      - - id: l
          set: {}
`;
const drawnLines=state=>plain(state.g.edges.filter(edge=>!/^(flow:|add:|trigger)/.test(edge.target+' ')&&!/^trigger/.test(edge.source)).map(edge=>`${edge.source}>${edge.target}${edge.kept?' kept':''}`).sort());
const drawTo=(state,from,to,handle,tell)=>{const made=actions.link(state.g,state.value,from,to,handle??null,tell);assert.equal(made.problem,undefined);return {state:apply(state,made.edit),note:made.note};};

test('a line kept from an unconnected card stays drawn while its other card is unconnected too, and is written once',()=>{
  let s=drawTo(open(KEPT),'l','x').state;
  assert.deepEqual(drawnLines(s),['a>x','l>x kept']);
  s=apply(s,actions.removeEdge(s.g,find(s.g,'a','x'),s.value));
  assert.deepEqual(drawnLines(s),['l>x kept'],'still drawn with both cards apart');
  assert.match(actions.link(s.g,s.value,'l','x').problem,/already connected/);
  s=drawTo(s,'a','x').state;
  assert.deepEqual(drawnLines(s),['a>x','l>x kept']);
  assert.equal(s.value.ui.cluaiz.lines.length,1);
  s=drawTo(s,'a','l').state;
  assert.deepEqual(drawnLines(s),['a>l','a>x','l>x'],'a line into the unconnected card makes it real');
  assert.equal(s.value.ui.cluaiz?.lines,undefined);
});

test('between unconnected cards every line drawn stays when one is added or removed',()=>{
  const s=open(KEPT.replace(/      - - id: l[\s\S]*$/,`      - - id: p
          set: {}
        - id: q
          set: {}
        - id: r
          needs: [p, q]
          set: {}
      - - id: m
          set: {}
`));
  assert.deepEqual(drawnLines(s),['a>x','p>q','p>r','q>r']);
  assert.deepEqual(drawnLines(apply(s,actions.removeEdge(s.g,find(s.g,'p','q'),s.value))),['a>x','p>r kept','q>r']);
  const more=drawTo(s,'m','q');
  assert.deepEqual(drawnLines(more.state),['a>x','m>q','p>q kept','p>r kept','q>r']);
  assert.equal(more.note,undefined,'no line went, so nothing is said');
  assert.match(actions.link(more.state.g,more.state.value,'r','p').problem,/close a circle/,'a circle through a kept line is refused');
});

test('a line left behind in the file does not take a new step with that name',()=>{
  const s=open(KEPT+`    lines:
      - from: l
        to: ask
`);
  const next=apply(s,actions.addItem({list:['steps'],index:2},{trigger:false,value:{id:'ask',ask:''}},s.value,s.g));
  assert.deepEqual(drawnLines(next),['a>x','x>ask']);
});

test('a kept line that becomes real says which other lines go with it',()=>{
  let s=open(KEPT.replace(/steps:[\s\S]*$/,`steps:
  - id: x
    set: {}
  - id: y
    set: {}
  - id: z
    needs: [x, y]
    set: {}
ui:
  cluaiz:
    loose:
      - - id: p
          if: true
          then: []
          else: []
`));
  s=drawTo(s,'p','z','then').state;
  const said=[], after=drawTo(s,'x','p',null,note=>said.push(note)).state;
  assert.ok(drawnLines(after).includes('p>z')&&drawnLines(after).includes('x>p'));
  assert.equal(said.length,1); assert.match(said[0],/"z" now runs after "p.*its old line is gone/);
});

test('removing a step joins the steps around it, and no needs names a step that is gone',()=>{
  const s=open(KEPT.replace(/steps:[\s\S]*$/,`steps:
  - id: a
    set: {}
  - id: side
    needs: []
    set: {}
  - id: b
    needs: [a]
    set: {}
  - id: c
    set: {}
  - id: d
    needs: [b, side]
    set: {}
`));
  const next=apply(s,actions.removeNodes(s.g,s.value,['b']));
  assert.deepEqual(drawnLines(next),['a>c','a>d','side>d'],'c does not wait for the step above it, which it never was joined to');
  assert.deepEqual(plain(next.value.steps.map(step=>step.needs??null)),[null,[],['a'],['a','side']]);
});

test('a step whose only line is removed is unconnected, and the start does not get a line to it by itself',()=>{
  const s=open(KEPT.replace(/ui:[\s\S]*$/,'').replace('  - id: x\n','  - id: m\n    set: {}\n  - id: x\n    needs: [a]\n'));
  const next=apply(s,actions.removeEdge(s.g,find(s.g,'a','x'),s.value));
  assert.equal(next.g.nodes.find(node=>node.id==='x').data.loose,true);
  assert.ok(!next.g.edges.some(edge=>edge.target==='x'));
});

test('a line from the start to a step that waits for others starts it where it stands',()=>{
  const s=open(KEPT.replace(/ui:[\s\S]*$/,'  - id: d\n    needs: [a, x]\n    set: {}\n'));
  const made=drawTo(s,'trigger:0','x');
  assert.deepEqual(plain(made.state.value.steps.map(step=>step.id)),['a','x','d'],'nothing moves');
  assert.deepEqual(drawnLines(made.state),['a>d','x>d']);
  assert.match(made.note,/waits for no other step/);
});

test('several edits of one change write a key once, so the file reads',()=>{
  const s=open(KEPT), twice=doc.editFlow(s.text,'yaml',file=>{doc.setValue(['steps',1,'needs'],['a'])(file);doc.moveSteps(['steps'],[1],null,[{needs:['l']}])(file);});
  assert.equal(doc.readFlow(twice).error,'');
  const renamed=apply(s,file=>{doc.setValue(['steps',1,'needs'],['a'])(file);doc.setValue(['ui','cluaiz','positions','a'],{x:1,y:2})(file);doc.renameId(['steps',0],'a','first')(file);});
  assert.deepEqual(plain(renamed.value.steps[1].needs),['first']);
  assert.deepEqual(plain(renamed.value.ui.cluaiz.positions),{first:{x:1,y:2}});
});

test('a webhook added from the nodes panel lists its secret in `secrets`, once', () => {
  const s=open(FLOW);
  const webhook={trigger:true,value:structuredClone(kinds.TRIGGER_KINDS.webhook.template)};
  const added=apply(s,actions.addItem({list:['on'],index:1},webhook,s.value,s.g));
  assert.deepEqual(plain(added.value.on[1]),{webhook:{secret:'env:FLOW_SECRET'}});
  assert.deepEqual(plain(added.value.secrets),['FLOW_SECRET'],'the Engine refuses a secret the automation does not list');
  const again=apply(added,actions.addItem({list:['on'],index:2},webhook,added.value,added.g));
  assert.deepEqual(plain(again.value.secrets),['FLOW_SECRET'],'not listed twice');
  const manual=apply(s,actions.addItem({list:['on'],index:1},{trigger:true,value:{manual:{}}},s.value,s.g));
  assert.equal(manual.value.secrets,undefined,'a trigger with no secret adds no list');
});
