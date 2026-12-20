/* Small, dependency-free reader for plain UTF-8 SRT and WebVTT. Times are integer ms. */
const TimedText = (() => {
  const pad = (value, size = 2) => String(value).padStart(size, '0')
  function clock(ms, decimal = '.') {
    if (!Number.isSafeInteger(ms) || ms < 0) throw Error('Invalid time in milliseconds.')
    const s = Math.floor(ms / 1000)
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => pad(n)).join(':') +
      decimal + pad(ms % 1000, 3)
  }
  function millis(value) {
    const parts = /^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value.trim())
    if (!parts) throw Error('Use HH:MM:SS.mmm, for example 00:00:02.400.')
    const ms = ((Number(parts[1] || 0) * 60 + +parts[2]) * 60 + +parts[3]) * 1000 + +parts[4]
    if (!Number.isSafeInteger(ms) || ms > 359999999) throw Error('Time must be below 100 hours.')
    return ms
  }
  const entities = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', apos: "'", lrm: '\u200e', rlm: '\u200f' }
  function parse(raw) {
    const input = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
    if (input.includes('\uFFFD') || input.includes('\0')) throw Error('Save the captions as UTF-8 and import again.')
    const vtt = /^WEBVTT(?:\s|$)/.test(input)
    const cues = []
    for (const [index, block] of input.split(/\n[ \t]*\n+/).entries()) {
      if (vtt && !block.includes('-->') && /^(WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(block)) continue
      const lines = block.split('\n')
      const head = lines[0].includes('-->') ? 0 : 1
      const match = /^\s*(\S+)\s*-->\s*(\S+)(?:\s+.*)?$/.exec(lines[head] || '')
      const fail = msg => { throw Error('Block ' + (index + 1) + ': ' + msg) }
      if (!match) fail('missing or malformed timestamp.')
      let start, end
      try { start = millis(match[1]); end = millis(match[2]) } catch (error) { fail(error.message) }
      if (start >= end) fail('end must follow start.')
      if (cues.length && cues.at(-1).start > start) fail('timestamps are out of order.')
      const body = lines.slice(head + 1).join('\n')
      if (body.includes('-->')) fail('separate captions with a blank line.')
      let text = body.replace(/<\/?(?:b|i|u|s|c|v|lang|ruby|rt|font)(?=[\s.>])[^>]*>|<\d[\d:.]+>/gi, '').trim()
      if (vtt) text = text.replace(/&(amp|lt|gt|nbsp|quot|apos|lrm|rlm);/g, (_, code) => entities[code])
      if (!text) fail('no caption text.')
      cues.push({ start, end, text })
    }
    if (!cues.length) throw Error('No captions found. Open a UTF-8 SRT or VTT file.')
    return cues
  }
  function write(cues, kind = 'srt') {
    const vtt = kind === 'vtt'
    const time = ms => clock(ms, vtt ? '.' : ',')
    return (vtt ? 'WEBVTT\n\n' : '') + cues.map(({start, end, text}, i) => {
      if (end <= start || !text.trim() || /\n\s*\n|-->/.test(text)) throw Error('Check caption ' + (i + 1) + '.')
      const body = vtt ? text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') : text
      return (vtt ? '' : (i + 1) + '\n') + time(start) + ' --> ' + time(end) + '\n' + body.trim()
    }).join('\n\n') + '\n'
  }
  return { parse, clock, millis, write }
})()
if (typeof module !== 'undefined') module.exports = TimedText
