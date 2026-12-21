const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {load}=require('./cepHarness.cjs');
const yaml=require(require.resolve('yaml',{paths:[path.join(__dirname,'..')]}));

const doc=load('src/features/automation/model/flowDoc.ts',{yaml});
const notes=load('src/features/automation/model/notes.ts',{'./flowDoc':doc});
const plain=value=>JSON.parse(JSON.stringify(value));
const FLOW=`automation: cluaiz.automation/1
name: notes
# kept
steps:
  - id: a
    set: { x: 1 }
`;
const open=text=>({text,value:doc.readFlow(text).value});
const apply=(state,edit)=>open(doc.editFlow(state.text,'yaml',edit));

test('a new note goes into ui.cluaiz.notes with n8n\'s size and the first free id; steps and comments stay',()=>{
  const s=open(FLOW);
  const one=notes.addNote(s.value,{x:10.4,y:-20.6});
  assert.equal(one.id,'n1');
  const a=apply(s,one.edit);
  assert.deepEqual(plain(a.value.ui.cluaiz.notes),[{id:'n1',text:notes.NOTE_TEXT,x:10,y:-21,width:240,height:160}],'colour 1 is not written');
  assert.match(a.text,/# kept/);
  assert.deepEqual(plain(a.value.steps),[{id:'a',set:{x:1}}]);
  const two=notes.addNote(a.value,{x:0,y:0},'hi');
  assert.equal(two.id,'n2');
  assert.equal(notes.notesOf(apply(a,two.edit).value).length,2);
});

test('a hand-written note gets defaults; sizes never go below the smallest; colours are 1 to 7 or #rrggbb',()=>{
  const s=open(FLOW+'ui:\n  cluaiz:\n    notes:\n      - text: hand\n      - { id: x, width: 20, height: 900, color: 12 }\n      - { id: own, color: "#12ABef" }\n      - { id: quick, color: "#22c55e" }\n      - { id: odd, color: "url(x)" }\n      - plain text\n');
  assert.deepEqual(plain(notes.notesOf(s.value)),[
    {id:'n1',text:'hand',x:0,y:0,width:240,height:160,color:1},
    {id:'x',text:'',x:0,y:0,width:150,height:900,color:7},
    {id:'own',text:'',x:0,y:0,width:240,height:160,color:'#12abef'},
    {id:'quick',text:'',x:0,y:0,width:240,height:160,color:4},
    {id:'odd',text:'',x:0,y:0,width:240,height:160,color:1},
  ]);
  assert.equal(notes.noteTint('#12abef'),'#12abef');
  assert.equal(notes.noteTint(4),'#22c55e');
  assert.equal(notes.noteColor('#12abef'),'#12abef');
});

test('changes to several notes are one edit; removing the last note takes the list away',()=>{
  let s=open(FLOW);
  s=apply(s,notes.addNote(s.value,{x:0,y:0}).edit);
  s=apply(s,notes.addNote(s.value,{x:300,y:0}).edit);
  s=apply(s,notes.changeNotes(s.value,{n1:{text:'**bold**',color:4},n2:{x:333.3,width:10}}));
  const [n1,n2]=notes.notesOf(s.value);
  assert.equal(n1.text,'**bold**'); assert.equal(n1.color,4);
  assert.equal(n2.x,333); assert.equal(n2.width,150,'the smallest width');
  s=apply(s,notes.removeNotes(s.value,['n1','n2']));
  assert.equal(s.value.ui?.cluaiz?.notes,undefined);
});

test('note ids on the canvas are split from step ids',()=>{
  assert.deepEqual(plain(notes.splitNoteIds(['a','note:n1','trigger:0','note:n2'])),{notes:['n1','n2'],rest:['a','trigger:0']});
});
