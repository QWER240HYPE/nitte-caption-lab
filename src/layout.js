/* Split by spaces, keeping registered multi-word phrases as one unit. */
const Layout = (() => {
  const segmenter = new Intl.Segmenter(undefined, {granularity: 'grapheme'})
  const length = text => Array.from(segmenter.segment(text)).length
  function protect(text, phrases) {
    const words = text.trim().split(/\s+/u)
    const key = word => word.replace(/^[\p{P}]+|[\p{P}]+$/gu, '').toLowerCase()
    const patterns = phrases.filter(s => s.trim()).map(s => s.trim().split(/\s+/).map(key))
      .filter(p => p.length > 1).sort((a,b) => b.length - a.length)
    const groups = []
    for (let i = 0; i < words.length;) {
      const found = patterns.find(p => p.every((k, n) => words[i+n] && key(words[i+n]) === k))
      const count = found?.length || 1
      const value = words.slice(i, i + count).join(' ')
      groups.push({value, count, size: length(value)})
      i += count
    }
    return groups
  }
  // Prefer balanced lines and a break after punctuation. Never split a protected group.
  function wrap(groups, columns) {
    const str = arr => arr.map(g => g.value).join(' ')
    const total = groups.reduce((sum,g) => sum + g.size + 1, -1)
    if (total <= columns || groups.length === 1) return str(groups)
    let left = -1, best = Infinity, at = 1
    for (let i = 1; i < groups.length; i++) {
      left += groups[i-1].size + 1
      const right = total - left - 1
      const overflow = Math.max(0, left - columns) + Math.max(0, right - columns)
      const score = 1000 * overflow + Math.abs(left - right) - (/[,.!?।]$/u.test(groups[i-1].value) ? 4 : 0)
      if (score < best) { best = score; at = i }
    }
    return str(groups.slice(0, at)) + '\n' + str(groups.slice(at))
  }
  function parts(cue, opts, words = null) {
    const groups = protect(cue.text, opts.phrases)
    if (!groups.length) throw Error('Empty caption. Add text or undo your change.')
    const runs = []
    let index = 0
    while (index < groups.length) {
      let stop = index, count = 0
      while (stop < groups.length) {
        const next = groups[stop]
        if (stop > index && count + next.count > opts.words) break
        if (stop > index && wrap(groups.slice(index, stop + 1), opts.columns).split('\n').some(line => length(line) > opts.columns)) break
        stop++
        count += next.count
      }
      // Avoid leaving a single word behind an otherwise full phrase.
      if (stop - index >= 3 && stop === groups.length - 1 && groups[stop].count + groups[stop-1].count <= opts.words &&
          groups[stop].size <= opts.columns && groups[stop-1].size <= opts.columns && !/[.!?।]$/u.test(groups[stop-1].value)) stop--
      runs.push(groups.slice(index, stop))
      index = stop
    }
    if (words) {
      // Word-level ASR gives better timing than estimating new boundaries.
      let position = 0
      return runs.map(run => {
        const first = words[position]
        position += run.reduce((n,g) => n + g.count, 0)
        const last = words[position - 1]
        return {start:first.start, end:last.end, source:first.source, lastSource:last.source,
          text:wrap(run, opts.columns)}
      })
    }
    const weights = runs.map(run => run.reduce((sum,g) => sum + g.size, 0))
    const duration = cue.end - cue.start
    if (duration < runs.length) throw Error('A cue is too short to split. Adjust its timing.')
    const total = weights.reduce((a,b) => a+b, 0)
    const base = Math.min(650, Math.floor(duration / runs.length))
    const remainder = duration - base * runs.length
    let start = cue.start, acc = 0
    return runs.map((run, i) => {
      acc += weights[i]
      const end = cue.start + base * (i + 1) + Math.round(remainder * acc / total)
      const result = { start, end, text: wrap(run, opts.columns) }
      start = end
      return result
    })
  }
  function layout(cues, opts) {
    if (![opts.words,opts.columns].every(n => Number.isInteger(n) && n > 0) ||
        !Number.isInteger(opts.shift)) throw Error('Use whole numbers in the settings.')
    const timed = cues.map((cue,i) => {
      const start = cue.start + opts.shift
      let end = cue.end + opts.shift
      if (start < 0) throw Error('The shift moves a cue before zero. Choose a smaller shift.')
      if (end >= 360000000) throw Error('Time must be below 100 hours.')
      if (opts.trim && cues[i+1]) end = Math.min(end, cues[i+1].start + opts.shift)
      if (end <= start) throw Error('Duplicate starts at cue ' + (i+1) + '. Adjust the source before trimming.')
      return {start, end, text:cue.text.trim(), source:i}
    })
    const output = []
    const single = c => c.text && !/\s/u.test(c.text)
    for (let i = 0; i < timed.length;) {
      const first = timed[i]
      if (!opts.join || !single(first)) {
        for (const part of parts(first, opts)) output.push({...part, source:i, lastSource:i})
        i++
        continue
      }
      let stop = i + 1
      while (stop < timed.length && single(timed[stop])) {
        const prior = timed[stop - 1]
        const pause = timed[stop].start - prior.end
        if (pause < 0 || pause > 350 || /[!?।。！？.]$/u.test(prior.text) || /^[-–—]/u.test(timed[stop].text)) break
        stop++
      }
      const words = timed.slice(i,stop)
      const joined = {text:words.map(c=>c.text).join(' ')}
      for (const part of parts(joined, opts, words)) output.push(part)
      i = stop
    }
    return output
  }
  function audit(cues, columns, speed) {
    let previousEnd = 0
    return cues.map((cue, i) => {
      const seconds = (cue.end - cue.start) / 1000
      const cps = length(cue.text.replaceAll('\n', ' ')) / seconds
      const flags = []
      if (previousEnd > cue.start || cues[i+1]?.start < cue.end) flags.push('Overlap')
      if (seconds < 0.65) flags.push('Brief')
      if (cps > speed) flags.push('Fast')
      if (cue.text.split('\n').some(line => length(line) > columns)) flags.push('Wide')
      previousEnd = Math.max(previousEnd, cue.end)
      return { flags, cps: Math.round(cps * 10) / 10 }
    })
  }
  return {layout, audit, length}
})()
if (typeof module !== 'undefined') module.exports = Layout
