const $ = id => document.getElementById(id)
const {clock, parse, write} = TimedText
function element(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  return el
}
function button(label, title, fn, cls = '') {
  const b = element('button', cls, label)
  b.title = title
  b.setAttribute('aria-label', title)
  b.onclick = fn
  return b
}
function message(text = '', error = false) {
  $('status').textContent = text
  $('status').classList.toggle('error', error)
}
function attempt(fn) {
  try { return fn() } catch (err) { message(err.message, true) }
}
function fileReader(id, handle) {
  $(id).onchange = async event => {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    try {
      if (file.size > 8000000) throw Error('Choose a text file under 8 MB.')
      handle(await file.text(), file.name)
    } catch (err) { message(err.message, true) }
  }
}
function save(filename, data, mime = 'text/plain') {
  const uri = URL.createObjectURL(new Blob([data], {type: mime + ';charset=utf-8'}))
  const link = element('a')
  link.href = uri
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(uri), 30000)
}
function numeric(id, fallback) {
  const el = $(id)
  if (!el.checkValidity() || !el.value.trim()) throw Error('Check ' + (el.getAttribute('aria-label') || id) + '.')
  return Number(el.value || fallback)
}
function clearVideo() {
  const v = $('video')
  v.pause()
  if (v.src) URL.revokeObjectURL(v.src)
  v.removeAttribute('src')
  v.load()
  v.hidden = true
  $('movieName').textContent = 'Add video'
}
function videoInput(onFile, onMetadata) {
  const v = $('video')
  $('movie').onchange = e => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    clearVideo()
    onFile?.(file)
    v.onloadedmetadata = () => {
      v.hidden = false
      $('movieName').textContent = 'Replace video'
      onMetadata?.(v)
    }
    v.onerror = () => {
      if (!v.getAttribute('src')) return
      v.hidden = true
      message('Preview unavailable. Try an H.264 MP4 or work from captions alone.', true)
    }
    v.src = URL.createObjectURL(file)
  }
}
function seek(time, play = false) {
  const v = $('video')
  if (v.hidden) return
  v.currentTime = time / 1000
  if (play) v.play().catch(() => message('Use the video controls to play.', true))
}
function safeName(name) {
  return name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 80) || 'edit'
}
