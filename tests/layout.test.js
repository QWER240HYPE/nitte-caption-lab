const test = require('node:test')
const assert = require('node:assert/strict')
const {layout,audit,length} = require('../src/layout')
const {parse} = require('../src/timed-text')
const source = parse(require('node:fs').readFileSync('examples/cafe.srt','utf8'))
const opts = {columns:18,words:3,shift:0,trim:true,phrases:['mira rao']}
test('Protected names stay on one line even when over budget', () => {
  const results = layout(source,{...opts,words:1,columns:6})
  const name = results.find(c=>c.text.includes('Mira'))
  assert.equal(name.text,'Mira Rao')
  assert.ok(audit([name],6,20)[0].flags.includes('Wide'))
})
test('Overlap trim changes only the earlier out point', () => {
  const clean = layout(source, opts)
  assert.equal(clean.filter(c=>c.source===0).at(-1).end,source[1].start)
  assert.ok(!audit(clean,18,20).some(r=>r.flags.includes('Overlap')))
  assert.ok(audit(layout(source,{...opts,trim:false}),18,20).some(r=>r.flags.includes('Overlap')))
})
test('Every split retains text, continuous timing and exact endpoints', () => {
  for (let w = 1; w <= 12; w++) {
    const parts = layout(source, {...opts,words:w,shift:400,trim:false})
    source.forEach((cue,idx)=>{
      const out = parts.filter(c=>c.source===idx)
      assert.equal(out[0].start,cue.start+400)
      assert.equal(out.at(-1).end,cue.end+400)
      assert.equal(out.map(c=>c.text).join(' ').replace(/\s+/gu,' '),cue.text)
      for (const [i,c] of out.entries()) {
        assert.ok(c.end>c.start)
        assert.ok(c.text.split('\n').length <= 2)
        if (i) assert.equal(out[i-1].end,c.start)
      }
    })
  }
})
test('Invalid timing or zero word budget stops export', () => {
  assert.throws(()=>layout(source,{...opts,shift:-501}))
  assert.throws(()=>layout([source[0],source[0]],opts))
  assert.throws(()=>layout(source,{...opts,words:0}))
  assert.throws(()=>layout([{start:0,end:1,text:'one two three four'}],opts))
})
test('Reading speed and brief duration are independent flags', () => {
  assert.deepEqual(audit([{text:'wait',start:0,end:100}],9,15)[0].flags,['Brief','Fast'])
  assert.equal(length('👩🏽‍💻'),1)
  assert.equal(length('कि'),1)
})
test('Word-level captions keep their original start and end across a phrase', () => {
  const words = ['Meet', 'Mira','Rao,','today.','Hi', 'there'].map((text,i) => ({text,start:i*200,end:i*200+180}))
  const out = layout(words,{...opts,join:true})
  assert.deepEqual(out.map(c=>[c.start,c.end,c.text]),[[0,580,'Meet Mira Rao,'],[600,780,'today.'],[800,1180,'Hi there']])
  assert.deepEqual(out.map(c=>[c.source,c.lastSource]),[[0,2],[3,3],[4,5]])
})
test('Word joins respect pauses, visible speaker breaks and disabled joins', () => {
  const words = ['One','two','three','—Four','five'].map((text,i)=>({text,start:i*200+(i>1?700:0),end:i*200+180+(i>1?700:0)}))
  assert.equal(layout(words,opts).length,5)
  assert.deepEqual(layout(words,{...opts,join:true}).map(c=>c.text),['One two','three','—Four five'])
})
