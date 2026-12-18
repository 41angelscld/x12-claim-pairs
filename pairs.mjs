// X12 Claim Pairs. No imports, storage or network. All reported positions are 1-based.
const limit = 8 * 1024 * 1024
const bad = (code, file=0, segment=0) => {
  throw Object.assign(new Error(code), {file, segment})
}

function selector(pattern) {
  // SEG:element or SEG:element:qualifier-in-first-element
  const m = /^([A-Z][A-Z0-9]{1,2}):([1-9][0-9]?)(?::([A-Za-z0-9_-]{1,16}))?$/.exec(pattern)
  if (!m || /^(ISA|IEA|GS|GE|ST|SE|BIN)$/.test(m[1])) bad('Invalid business key selector')
  return row => row[0] === m[1] && (!m[3] || row[1] === m[3]) ? (row[+m[2]] || '').trim() : null
}

function separators(input, file) {
  if (!input.startsWith('ISA')) return ['*','~']
  const element = input[3], sub = input[104], term = input[105]
  const delimiters = [element, sub, term]
  if (+input.slice(84,89) >= 402) delimiters.push(input[82])
  if (!/^[0-9]{5}$/.test(input.slice(84,89)) ||
      new Set(delimiters).size !== delimiters.length ||
      delimiters.some(c => !c || /[a-zA-Z0-9\s]/.test(c)) ||
      [6,17,20,31,34,50,53,69,76,81,83,89,99,101,103].some(i => input[i] !== element) ||
      input.slice(0,105).split(element).length !== 17) bad('Unsupported or malformed ISA', file, 1)
  return [element,term]
}

export function inspect(files, {request, response} = {}) {
  if (!Array.isArray(files) || !files.length || files.length > 32 ||
      files.some(x => typeof x !== 'string') ||
      files.reduce((s,x) => s+x.length,0) > limit) bad('Supply 1 to 32 ASCII files up to 8 MiB total')
  if (Boolean(request) !== Boolean(response)) bad('Set both business keys')
  const rules = request ? {844:selector(request),849:selector(response)} : null
  const refs = new Map(), missingKey = []
  const counts = {requests:0,responses:0,acknowledgments:0,other:0}
  let total = 0
  files.forEach((text, index) => {
    const file = index+1
    const input = text.replace(/^\uFEFF/,'').trim()
    if (!input || /[^\x20-\x7e\r\n]/.test(input)) bad('Empty or non-ASCII input', file)
    const [element,term] = separators(input,file)
    const wrapped = input.startsWith('ISA'), grouped = wrapped || input.startsWith('GS'+element)
    let segment = 0, pos = 0, isa = null, gs = null, tx = null, groups = 0, ended = false
    const fail = code => bad(code, file, segment)
    const check = (v,expected) => /^\d+$/.test(v) && +v === expected
    const controls = new Set()
    while (pos < input.length) {
      const stop = input.indexOf(term,pos)
      segment++
      if (stop < 0) fail('Missing final segment terminator')
      if (++total > 120000 || stop-pos > 65536) fail('Input complexity limit')
      const s = input.slice(pos,stop).replace(/^[\r\n]+/,'')
      pos = stop+1
      if (/[\r\n]/.test(s)) fail('Line break inside segment')
      const row = s.split(element), [id,a,b] = row
      if (ended || !/^[A-Z][A-Z0-9]{1,2}$/.test(id) || id === 'BIN') fail('Unexpected segment or unsupported block')
      if (id === 'ISA') {
        if (!wrapped || segment !== 1 || !/^\d{9}$/.test(row[13])) fail('Invalid ISA control or extra interchange')
        isa = row[13]
      } else if (id === 'GS') {
        if (!grouped || gs || tx || !row[6] || (wrapped && !isa)) fail('Unexpected GS')
        gs = {control:row[6], transactions:0}
        controls.clear()
        groups++
      } else if (id === 'ST') {
        if (tx || (grouped && !gs) || !/^\d{3}$/.test(a) || !b) fail('Unexpected or invalid ST')
        if (controls.has(b)) fail('Repeated ST control within group or bare file')
        controls.add(b)
        tx = {kind:a,control:b,start:segment,keys:new Set(),empty:false}
      } else if (id === 'SE') {
        if (!tx || !check(a,segment-tx.start+1) || b !== tx.control) fail('SE count or control mismatch')
        if (gs) gs.transactions++
        const kind = tx.kind
        if (kind === '844' || kind === '849') {
          counts[kind === '844' ? 'requests' : 'responses']++
          if (rules) {
            const location = {file,segment:tx.start}
            if (tx.empty || tx.keys.size !== 1) missingKey.push({...location,kind})
            else {
              const key = tx.keys.values().next().value
              if (!refs.has(key)) refs.set(key,{requests:[],responses:[]})
              refs.get(key)[kind === '844' ? 'requests' : 'responses'].push(location)
            }
          }
        } else if (kind === '997' || kind === '999') counts.acknowledgments++
        else counts.other++
        tx = null
      } else if (id === 'GE') {
        if (!gs || tx || !gs.transactions || !check(a,gs.transactions) || b !== gs.control) fail('GE count or control mismatch')
        gs = null
      } else if (id === 'IEA') {
        if (!isa || gs || tx || !groups || !check(a,groups) || b !== isa) fail('IEA count or control mismatch')
        ended = true
      } else {
        if (!tx) fail('Data outside transaction')
        if (rules && (tx.kind === '844' || tx.kind === '849')) {
          const key = rules[tx.kind](row)
          if (key === '') tx.empty = true
          else if (key !== null) tx.keys.add(key)
        }
      }
    }
    if (tx || gs || (wrapped && !ended)) fail('Truncated envelope')
  })
  const summary = {files:files.length,segments:total,...counts,matching:Boolean(rules)}
  if (!rules) return summary
  Object.assign(summary,{pairs:0,withoutResponse:[],withoutRequest:[],ambiguous:[],missingKey})
  for (const pair of refs.values()) {
    const {requests:r,responses:s} = pair
    if (r.length > 1 || s.length > 1) summary.ambiguous.push(pair)
    else if (!s.length) summary.withoutResponse.push(r[0])
    else if (!r.length) summary.withoutRequest.push(s[0])
    else summary.pairs++
  }
  return summary
}

