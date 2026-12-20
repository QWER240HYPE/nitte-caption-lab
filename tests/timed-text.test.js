const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const tt = require('../src/timed-text')
const fixture = [{start:0, end:2500, text:'शुरू!\nOne & two'}, {start:3300,end:3607600,text:'ಊಟ ಆಯ್ತಾ?'}]
test('SRT keeps UTF-8, multiline text, hours, BOM and Windows line endings', () => {
  assert.deepEqual(tt.parse('\uFEFF' + tt.write(fixture).replaceAll('\n','\r\n')),fixture)
})
test('WebVTT preserves literal ampersands and brackets', () => {
  const data = [{...fixture[0], text:'<b> for bold & "yes"'}]
  assert.deepEqual(tt.parse(tt.write(data,'vtt')),data)
})
test('WebVTT skips metadata, ids, positioning, notes and style markup', () => {
  const raw = 'WEBVTT\n\nNOTE editor\ncomment\n\nname\n00:00.000 --> 00:02.500 align:start\n<v Host><i>Thanks</i> &amp; bye'
  assert.deepEqual(tt.parse(raw),[{start:0,end:2500,text:'Thanks & bye'}])
})
test('Invalid or out-of-order cues are reported', () => {
  for (const raw of ['','00:00.000 --> 00:00.000\ntext', '00:00:70,120 --> 00:01:12,700\nwhat', '00:00.001 --> 00:00.200',tt.write(fixture.slice().reverse()),'Timing is missing\nText',tt.write(fixture).replace('\n\n','\n')]) assert.throws(()=>tt.parse(raw))
})
test('Millisecond conversions stay exact', () => {
  for (const ms of [0,1,60,999,60000,1234567,86399999,359999999]) assert.equal(tt.millis(tt.clock(ms)),ms)
})
test('The demo uses the example file verbatim', () => {
  const demo = fs.readFileSync('src/demo.js','utf8')
  const raw = fs.readFileSync('examples/' + fs.readdirSync('examples').find(f=>f.endsWith('.srt')), 'utf8')
  assert.ok(demo.includes(raw))
  assert.deepEqual(tt.parse(tt.write(tt.parse(raw))),tt.parse(raw))
})
