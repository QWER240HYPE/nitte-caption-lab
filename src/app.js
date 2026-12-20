let source = [], results = [], issues = [], selected = 0, name = '', historyStack = []
function settings() {
  return {
    words: numeric('words'), columns: numeric('columns'), speed: numeric('speed'),
    shift: numeric('shift'), trim: $('trim').checked, join: $('join').checked, phrases: $('phrases').value.split(',')
  }
}
function focusCue(i, jump = true, scroll = true) {
  if (!results[i]) return
  const list = $('output')
  list.children[selected]?.classList.remove('current')
  $('meter').children[selected]?.classList.remove('selected')
  selected = i
  const row = list.children[i]
  row.classList.add('current')
  $('meter').children[i].classList.add('selected')
  if (scroll) {
    const offset = row.getBoundingClientRect().top - list.getBoundingClientRect().top
    if (offset < 0 || offset + row.offsetHeight > list.clientHeight) list.scrollTop += offset - 40
  }
  const cue = results[i]
  $('subtitle').textContent = cue.text
  $('tc').textContent = clock(cue.start)
  $('prev').disabled = i === 0
  $('next').disabled = i === results.length - 1
  $('sourceWord').hidden = cue.source === cue.lastSource
  $('sourceWord').replaceChildren()
  for (let n=cue.source; n<=cue.lastSource; n++) {
    const option = element('option', '', (n+1) + ' · ' + source[n].text.slice(0,80))
    option.value = n
    $('sourceWord').append(option)
  }
  editSource(cue.source)
  if (jump) { $('video').pause(); seek(cue.start) }
}
function editSource(index) {
  $('sourceWord').value = index
  $('original').textContent = 'Edit source cue ' + (index + 1)
  $('editText').value = source[index].text
  $('start').value = clock(source[index].start)
  $('end').value = clock(source[index].end)
}
$('sourceWord').onchange = () => editSource(Number($('sourceWord').value))
function render(index = results[selected]?.source || 0) {
  $('srt').disabled = $('vtt').disabled = true
  const opts = settings()
  const updated = Layout.layout(source, opts)
  issues = Layout.audit(updated, opts.columns, opts.speed)
  results = updated
  const review = issues.filter(item => item.flags.length).length
  const trims = source.filter((c, i) => source[i+1]?.start < c.end).length
  $('count').textContent = results.length
  $('sourceCount').textContent = source.length
  $('warnings').textContent = review
  $('fileTitle').textContent = name
  $('issue').disabled = review === 0
  $('undo').disabled = !historyStack.length
  $('output').replaceChildren()
  $('meter').replaceChildren()
  results.forEach((cue, i) => {
    const item = element('div', 'listitem')
    item.onclick = () => focusCue(i)
    const top = element('div','spread')
    const detail = element('div', 'line')
    const time = button(clock(cue.start), 'Review cue ' + (i+1), () => {}, 'time')
    detail.append(time, element('span','mono', ((cue.end - cue.start)/1000).toFixed(2) + 's · ' + issues[i].cps + ' cps'))
    const flags = element('div', 'line')
    for (const flag of issues[i].flags) flags.append(element('span', 'badge', flag))
    top.append(detail,flags)
    const line = element('p', '', cue.text)
    line.dir = 'auto'
    item.append(top, line)
    $('output').append(item)
    const bar = element('i', issues[i].flags.length ? 'alert' : '')
    bar.style.flexGrow = cue.end - cue.start
    $('meter').append(bar)
  })
  focusCue(Math.max(0, results.findIndex(c => c.source <= index && c.lastSource >= index)))
  $('srt').disabled = $('vtt').disabled = false
  message((name === 'cafe.srt' && sample ? 'Sample · ' : '') +
    (opts.trim && trims ? 'Trimmed overlaps on ' + trims + ' source cue(s). ' : '') +
    'Select a line to check its timing or edit the source.')
}
let sample = false
function load(raw, filename, demo = false) {
  const parsed = parse(raw)
  if (demo) clearVideo()
  source = parsed
  name = filename
  sample = demo
  historyStack = []
  $('shift').value = '0'
  $('phrases').value = sample ? 'Mira Rao' : ''
  $('join').checked = source.length >= 3 && source.filter(c=>!(/\s/u.test(c.text))).length / source.length >= 0.8
  $('trim').checked = !source.some((c, i) => source[i+1]?.start === c.start)
  preset('reel')
  render(0)
}
function preset(p) {
  const profile = {reel:[5,22,20], story:[9,32,18], wide:[14,42,18]}[p]
  if (!profile) return
  $('profile').value = p
  ;['words','columns','speed'].forEach((id,i) => { $(id).value = profile[i] })
}
$('profile').onchange = () => attempt(() => {preset($('profile').value); render()})
for (const id of ['words','columns','speed','phrases','trim','shift','join']) {
  $(id).oninput = () => attempt(() => {
    if (['words','columns','speed'].includes(id)) $('profile').value = 'custom'
    render()
  })
}
$('editor').onsubmit = e => {
  e.preventDefault()
  attempt(() => {
    const i = Number($('sourceWord').value)
    const change = { start:TimedText.millis($('start').value), end:TimedText.millis($('end').value), text:$('editText').value.trim() }
    if (change.start >= change.end || source[i-1]?.start > change.start || source[i+1]?.start < change.start)
      throw Error('End must follow start and cues must stay in order.')
    if (!change.text || change.text.includes('-->')) throw Error('Check the cue text.')
    const copy = source.slice()
    copy[i] = change
    Layout.layout(copy, settings())
    historyStack.push({ i, old:source[i] })
    source = copy
    render(i)
    editSource(i)
  })
}
$('undo').onclick = () => attempt(() => {
  const {i, old} = historyStack.at(-1)
  const copy = source.slice()
  copy[i] = old
  Layout.layout(copy, settings())
  historyStack.pop()
  source = copy
  render(i)
})
$('prev').onclick = () => focusCue(selected - 1)
$('next').onclick = () => focusCue(selected + 1)
$('issue').onclick = () => {
  for (let i = 1; i <= results.length; i++) {
    const n = (selected + i) % results.length
    if (issues[n].flags.length) return focusCue(n)
  }
}
for (const type of ['srt','vtt']) $(type).onclick = () => attempt(() => {
  save(safeName(name) + '-clean.' + type, write(results, type))
})
$('demo').onclick = () => attempt(() => load(DEMO, 'cafe.srt', true))
fileReader('file', load)
videoInput(null, () => seek(results[selected].start))
$('video').ontimeupdate = () => {
  const t = $('video').currentTime * 1000
  if ($('video').hidden || $('video').paused) return
  const idx = results.findIndex(c => t >= c.start && t < c.end)
  if (idx < 0) $('subtitle').textContent = ''
  else if (idx !== selected) focusCue(idx, false)
  else $('subtitle').textContent = results[idx].text
}
$('editText').onfocus = () => $('video').pause()
load(DEMO, 'cafe.srt', true)
