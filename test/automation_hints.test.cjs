const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const doc=load('src/features/automation/model/flowDoc.ts',{yaml});
const icons=new Proxy({},{get:(_,name)=>name});
const kinds=load('src/features/automation/model/kinds.ts',{'@cluaiz/ui/icon':icons});
const reach=load('src/features/automation/model/reach.ts',{'./flowDoc':doc});
const hints=load('src/features/automation/model/hints.ts',{'./flowDoc':doc,'./kinds':kinds,'./reach':reach});
const FLOW=doc.readFlow(`automation: cluaiz.automation/1
name: hints
inputs:
  who: { type: string, description: Who to greet }
on:
  - webhook: {}
steps:
  - id: list
    call: fs.list
  - id: keep
    set: { folder: x }
  - id: each_file
    each: "\${{ steps.list.output.items }}"
    as: file
    do:
      - id: read
        call: fs.read
`).value;
const plain=value=>JSON.parse(JSON.stringify(value));
const texts=list=>plain(list.map(hint=>hint.text));

test('the names come from the file, the trigger kinds and the run shown',()=>{
  const all=texts(hints.expressionHints(FLOW,[{id:'list',output:{items:[{path:'a.txt',size:3}],'odd key':1}}],['steps',2,'do',0]));
  for (const name of ['inputs.who','trigger.body','trigger.headers','steps.list.output','steps.keep.status','vars.folder','steps.list.output.items','steps.list.output.items[0]','steps.list.output.items[0].path','steps.list.output["odd key"]','file','index','items','run.id','now'])
    assert.ok(all.includes(name),name);
  assert.ok(!all.includes('trigger.scheduled_for'),'no schedule trigger here');
  assert.ok(!all.includes('item'),'the loop names its item file');
  assert.ok(!all.some(name=>name.includes('.input')),'a step has no input to refer to');
  assert.ok(!all.some(name=>name.startsWith('steps.read')||name.startsWith('steps.each_file')),'a step cannot read itself or the loop around it');
  const outside=texts(hints.expressionHints(FLOW,[],['steps',0]));
  assert.ok(!outside.includes('file')&&!outside.includes('index'),'outside the loop');
});

test('the reference at the caret is the text after an open ${{',()=>{
  assert.deepEqual(plain(hints.openReference('Hi ${{ ste')),{start:7,query:'ste'});
  assert.deepEqual(plain(hints.openReference('${{')),{start:3,query:''});
  assert.equal(hints.openReference('Hi ${{ a }} and'),null,'closed');
  assert.equal(hints.openReference('Hi there'),null);
  assert.equal(hints.openReference('${{ a b'),null,'a space ends the name');
});

test('matches go one level at a time',()=>{
  const all=hints.expressionHints(FLOW,[{id:'list',output:{items:[{path:'a'}]}}],null);
  assert.deepEqual(texts(hints.matchHints(all,'st')),['steps']);
  assert.deepEqual(texts(hints.matchHints(all,'steps.')),['steps.list','steps.keep','steps.each_file']);
  assert.deepEqual(texts(hints.matchHints(all,'steps.list.o')),['steps.list.output']);
  assert.deepEqual(texts(hints.matchHints(all,'steps.list.output.')),['steps.list.output.items']);
  assert.deepEqual(texts(hints.matchHints(all,'steps.list.output.items[')),['steps.list.output.items[0]']);
});

test('only steps that ran before are offered, as the Engine checks it',()=>{
  const flow=doc.readFlow(`automation: cluaiz.automation/1
name: reach
on: [ { manual: {} } ]
on_error: [ { id: tell, emit: failed } ]
steps:
  - { id: first, call: fs.list }
  - id: both
    parallel:
      left: [ { id: l1, call: fs.list }, { id: l2, call: fs.read } ]
      right: [ { id: r1, call: fs.read } ]
  - id: pick
    switch: [ { when: true, do: [ { id: s1, call: fs.read }, { id: s2, call: fs.read } ] } ]
  - id: again
    repeat: [ { id: turn, call: fs.read } ]
    until: true
    on_error: [ { id: mend, call: fs.read } ]
  - { id: alone, needs: [first], call: fs.read }
`).value;
  const steps=at=>[...new Set(texts(hints.expressionHints(flow,[],at)).filter(name=>/^steps\.\w+$/.test(name)))].map(name=>name.slice(6)).sort();
  const has=(at,name)=>texts(hints.expressionHints(flow,[],at)).includes(name);
  assert.deepEqual(steps(['steps',0]),[]);
  assert.deepEqual(steps(['steps',1,'parallel','left',1]),['first','l1']);
  assert.deepEqual(steps(['steps',1,'parallel','right',0]),['first']);
  assert.deepEqual(steps(['steps',2,'switch',0,'do',1]),['both','first','s1']);
  assert.deepEqual(steps(['steps',3,'repeat',0]),['again','both','first','pick'],'a round reads the round before');
  assert.deepEqual(steps(['steps',4]),['first'],'needs decides, not the order');
  assert.deepEqual(steps(['on_error',0]),['again','alone','both','first','pick']);
  assert.ok(has(['steps',3,'repeat',0],'round')&&!has(['steps',4],'round'));
  assert.ok(has(['on_error',0],'error')&&has(['steps',3,'on_error',0],'error')&&!has(['steps',0],'error'));
});

test('event names: emit steps anywhere, event triggers and waits; names made at run time are left out',()=>{
  const flows=load('src/features/automation/studio/useProjectFlows.ts',{yaml,'../../../api/engine/automation':{automationProject:()=>'',flowsApi:{}},'react':{useEffect(){},useState(){return [null,()=>{}];}}});
  const found=flows.eventsOf(doc.readFlow(`automation: cluaiz.automation/1
name: e
on:
  - event: order.paid
steps:
  - id: one
    emit: report.ready
  - id: loop
    each: [1]
    do:
      - emit: "\${{ vars.name }}"
      - wait: { event: approved }
ui: { cluaiz: { notes: [{ emit: not.a.step }] } }
`).value);
  assert.deepEqual(plain(found),{emits:['report.ready'],listens:['approved','order.paid']});
});
