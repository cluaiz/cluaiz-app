const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const doc=load('src/features/automation/model/flowDoc.ts',{yaml});
const reach=load('src/features/automation/model/reach.ts',{'./flowDoc':doc});
const pins=load('src/features/automation/model/pins.ts',{'./flowDoc':doc,'./reach':reach});
const runs=load('src/features/automation/studio/runActions.ts',{'../model/flowDoc':doc,'../model/pins':pins,'../model/reach':reach});
const plain=value=>JSON.parse(JSON.stringify(value));
const FLOW=`automation: cluaiz.automation/1
name: pins
on:
  - schedule: "0 9 * * *"
outputs:
  total: "\${{ steps.c.output }}"
steps:
  - id: a
    call: fs.list
  - id: b
    set: { n: 1 }
  - id: c
    set: { m: 2 }
ui:
  cluaiz:
    positions: { a: { x: 1, y: 2 } }
`;
const open=text=>({text,value:doc.readFlow(text).value});
const apply=(state,edit)=>open(doc.editFlow(state.text,'yaml',edit));

test('a pin goes into ui.cluaiz.pins; the last one taken away takes the map; only steps the file has are sent',()=>{
  let s=open(FLOW);
  s=apply(s,pins.setPin(s.value,'a',{items:[1]}));
  s=apply(s,pins.setPin(s.value,'gone',1));
  assert.deepEqual(plain(pins.pinsOf(s.value)),{a:{items:[1]},gone:1});
  assert.deepEqual(plain(pins.runMocks(s.value,doc.stepIds(s.value.steps))),{a:{items:[1]}});
  s=apply(s,pins.setPin(s.value,'a',undefined));
  s=apply(s,pins.setPin(s.value,'gone',undefined));
  assert.equal(s.value.ui.cluaiz.pins,undefined);
  assert.equal(pins.runMocks(s.value,doc.stepIds(s.value.steps)),undefined);
});

test('renaming a step moves its pin',()=>{
  let s=open(FLOW);
  s=apply(s,pins.setPin(s.value,'b',{n:1}));
  s=apply(s,doc.renameId(['steps',1],'b','keep'));
  assert.deepEqual(plain(pins.pinsOf(s.value)),{keep:{n:1}});
});

test('run up to here: a manual copy ending at the step; earlier steps reuse the run shown, pins win',()=>{
  let s=open(FLOW);
  s=apply(s,pins.setPin(s.value,'a',{pinned:true}));
  const made=runs.copyUpTo(s.value,['steps',1],[{id:'a',status:'succeeded',output:{ran:true}},{id:'b',status:'succeeded',output:{old:1}}]);
  assert.deepEqual(plain(made.copy.steps.map(step=>step.id)),['a','b']);
  assert.deepEqual(plain(made.copy.on),[{manual:{}}]);
  assert.equal(made.copy.outputs,undefined,'the outputs read steps the copy has not');
  assert.equal(made.copy.ui,undefined);
  assert.deepEqual(plain(made.mocks),{a:{pinned:true}},'b itself runs; a pin wins over the run shown');
  const last=runs.copyUpTo(s.value,['steps',2],[{id:'a',status:'failed'},{id:'b',status:'succeeded',output:{n:1}}]);
  assert.deepEqual(plain(last.copy.steps.map(step=>step.id)),['a','b','c']);
  assert.deepEqual(plain(last.mocks),{a:{pinned:true}},'a set runs again, so vars are there');
  assert.match(runs.copyUpTo(s.value,['ui','cluaiz','loose',0,0],[]),/Connect it first/);
});

const NESTED=open(`automation: cluaiz.automation/1
name: nested
on_error:
  - emit: failed
steps:
  - id: late
    needs: [early]
    call: fs.read
  - id: early
    needs: []
    call: fs.list
  - id: hidden
    needs: [early]
    secret_output: true
    call: fs.read
  - id: choose
    needs: [hidden]
    if: true
    then:
      - id: draft
        ask: Write it
      - id: send
        tool: mcp:mail/send
    else:
      - id: other
        tool: mcp:mail/send
    output: "\${{ steps.send.output }}"
  - id: both
    parallel:
      left: [ { id: l1, call: fs.list }, { id: l2, call: fs.delete } ]
      right: [ { id: r1, call: fs.delete } ]
  - id: loop
    each: [1, 2]
    do: [ { id: item_step, call: fs.read } ]
`).value;
const SHOWN=['late','early','hidden','choose'].map(id=>({id,status:'succeeded',output:id}));
const ids=list=>plain(list.map(step=>step.id));

test('run up to here keeps only the steps this one waits for, whatever their order in the file',()=>{
  const made=runs.copyUpTo(NESTED,['steps',0],SHOWN);
  assert.deepEqual(ids(made.copy.steps),['late','early']);
  assert.deepEqual(plain(made.mocks),{early:'early'});
  assert.equal(made.copy.on_error,undefined);
});

test('run up to here inside a branch: nothing after it or beside it runs, a secret output is made again',()=>{
  const made=runs.copyUpTo(NESTED,['steps',3,'then',0],SHOWN);
  const choose=made.copy.steps.at(-1);
  assert.deepEqual(ids(made.copy.steps),['early','hidden','choose']);
  assert.deepEqual(ids(choose.then),['draft'],'the mail after it is not sent');
  assert.deepEqual(plain(choose.else),[]);
  assert.equal(choose.output,undefined,'it read a step the copy has not');
  assert.deepEqual(plain(made.mocks),{early:'early'},'the branch itself runs; *** is not reused');
  const both=runs.copyUpTo(NESTED,['steps',4,'parallel','left',0],[]).copy.steps.at(-1);
  assert.deepEqual(ids(both.parallel.left),['l1']);
  assert.deepEqual(plain(both.parallel.right),[]);
  assert.equal(NESTED.steps[3].then.length,2,'the file is not touched');
});

test('what cannot be pinned: a secret output, one round of a loop, a very large output',()=>{
  assert.equal(pins.pinProblem(NESTED,['steps',0],{a:1}),null);
  assert.match(pins.pinProblem(NESTED,['steps',2],'***'),/secret/);
  assert.match(pins.pinProblem(NESTED,['steps',5,'do',0],1),/loop/);
  assert.equal(pins.pinProblem(NESTED,['steps',3,'then',0],1),null,'a branch is no loop');
  assert.match(pins.pinProblem(NESTED,['steps',0],'x'.repeat(pins.MAX_PIN+1)),/too large/);
});

test('a name taken over: a leftover entry gives way, and a deleted step leaves nothing behind',()=>{
  const left=open(FLOW.replace('positions: { a: { x: 1, y: 2 } }','positions: { a: { x: 1, y: 2 }, old: { x: 9, y: 9 } }\n    pins: { a: 1 }\n    groups: [ { name: g, nodes: [a, b] }, { name: h, nodes: [a] } ]'));
  const named=apply(left,doc.renameId(['steps',0],'a','old'));
  assert.deepEqual(plain(named.value.ui.cluaiz.positions),{old:{x:1,y:2}});
  const gone=apply(left,doc.forgetSteps(['a']));
  assert.deepEqual(plain(gone.value.ui.cluaiz),{positions:{old:{x:9,y:9}},groups:[{name:'g',nodes:['b']}]});
});
