const {test}=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('./cepHarness.cjs');

const cond=load('src/features/automation/nodes/if/conditions.ts',{});
const cron=load('src/features/automation/nodes/schedule/cron.ts',{});
const plain=value=>JSON.parse(JSON.stringify(value));

test('a typed value becomes the Engine operand it means',()=>{
  assert.deepEqual(plain(cond.operand('${{ steps.a.output.total }}')),{var:'steps.a.output.total'});
  assert.equal(cond.operand('5000'),5000);
  assert.equal(cond.operand('-2.5'),-2.5);
  assert.equal(cond.operand('true'),true);
  assert.equal(cond.operand('null'),null);
  assert.equal(cond.operand('delhi'),'delhi');
  assert.equal(cond.operand('5 kg'),'5 kg');
});

test('rows are written as the expressions of docs/automation/expressions.md',()=>{
  const total='${{ steps.order.output.total }}',city='${{ steps.order.output.city }}';
  assert.equal(cond.toExpression({join:'all',rows:[]}),true,'no row always holds');
  assert.deepEqual(plain(cond.toExpression({join:'all',rows:[{left:total,op:'gt',right:'5000'}]})),{gt:[{var:'steps.order.output.total'},5000]});
  assert.deepEqual(plain(cond.toExpression({join:'any',rows:[{left:total,op:'gt',right:'5000'},{left:city,op:'eq',right:'Delhi',ignoreCase:true}]})),
    {any:[{gt:[{var:'steps.order.output.total'},5000]},{eq:[{lower:{var:'steps.order.output.city'}},{lower:'Delhi'}]}]});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'not_contains',right:'x'})),{not:{contains:[{var:'steps.order.output.city'},'x']}});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'matches',right:'^d',ignoreCase:true})),{matches:[{var:'steps.order.output.city'},'^d','i']});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'empty',right:''})),{empty:{var:'steps.order.output.city'}});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'not_empty',right:''})),{not:{empty:{var:'steps.order.output.city'}}});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'exists',right:''})),{exists:'steps.order.output.city'});
  assert.deepEqual(plain(cond.rowExpression({left:city,op:'not_exists',right:''})),{not:{exists:'steps.order.output.city'}});
});

test('every operator reads back as the row it was written from',()=>{
  for(const op of cond.OPERATORS){
    for(const ignoreCase of op.text?[false,true]:[false]){
      const row={left:'${{ inputs.a }}',op:op.id,right:op.unary?'':'7',...(ignoreCase&&{ignoreCase:true})};
      const back=cond.conditionsOf(cond.toExpression({join:'all',rows:[row]}));
      const want=op.id==='exists'||op.id==='not_exists'?{...row}:row;
      assert.deepEqual(plain(back),{join:'all',rows:[want]},`${op.id}${ignoreCase?' ignoring case':''}`);
    }
  }
  const two={join:'any',rows:[{left:'${{ inputs.a }}',op:'lt',right:'3'},{left:'${{ inputs.b }}',op:'starts_with',right:'INV-'}]};
  assert.deepEqual(plain(cond.conditionsOf(cond.toExpression(two))),two);
});

test('an expression the rows cannot show is left to YAML, never rewritten',()=>{
  assert.equal(cond.conditionsOf({between:[{var:'x'},1,5]}),null);
  assert.equal(cond.conditionsOf({all:[{gt:[{var:'x'},1]},{between:[{var:'x'},1,5]}]}),null);
  assert.equal(cond.conditionsOf({gt:[{length:{var:'x'}},1]}),null,'a computed side');
  assert.equal(cond.conditionsOf({eq:[{lower:{var:'x'}},'a']}),null,'lower on one side only');
  assert.deepEqual(plain(cond.conditionsOf(undefined)),{join:'all',rows:[]});
  assert.deepEqual(plain(cond.conditionsOf(true)),{join:'all',rows:[]});
});

test('the schedule form writes and reads five-field cron lines',()=>{
  const base={interval:'days',every:1,minute:0,hour:9,weekdays:[1],day:1,cron:''};
  const cases=[
    [{...base,interval:'minutes',every:1},'* * * * *'],
    [{...base,interval:'minutes',every:15},'*/15 * * * *'],
    [{...base,interval:'hours',every:1,minute:30},'30 * * * *'],
    [{...base,interval:'hours',every:6,minute:5},'5 */6 * * *'],
    [{...base,interval:'days',hour:9,minute:0},'0 9 * * *'],
    [{...base,interval:'weeks',hour:18,minute:45,weekdays:[5,1,3]},'45 18 * * 1,3,5'],
    [{...base,interval:'months',hour:7,minute:0,day:15},'0 7 15 * *'],
  ];
  for(const [form,line] of cases){
    assert.equal(cron.toCron(form),line);
    const back=cron.fromCron(line);
    assert.equal(back.interval,form.interval,line);
    assert.equal(cron.toCron(back),line,`${line} reads back`);
  }
  assert.deepEqual(plain(cron.fromCron('0 9 * * mon,fri').weekdays),[1,5],'day names');
  assert.deepEqual(plain(cron.fromCron('0 9 * * 7').weekdays),[0],'7 is Sunday');
  for(const line of ['0 9 * * 1-5','0 9 1 1 *','*/5 9-17 * * *','0 9 1 * 1','x','']){
    const form=cron.fromCron(line);
    assert.equal(form.interval,'custom',line);
    assert.equal(cron.toCron(form),line.trim(),`${line} stays as typed`);
  }
  assert.equal(cron.describe(cron.fromCron('45 18 * * 1,3,5')),'Every Mon, Wed, Fri at 18:45');
  assert.equal(cron.describe(cron.fromCron('*/15 * * * *')),'Every 15 minutes');
});

test('{ any: [] } never holds, so it is shown as YAML, not as rows that read "always"', () => {
  assert.equal(cond.conditionsOf({ any: [] }), null);
  assert.deepEqual(plain(cond.conditionsOf({ all: [] })), { join: "all", rows: [] });
});
