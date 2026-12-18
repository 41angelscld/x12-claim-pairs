import {readFileSync,statSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {inspect} from './pairs.mjs'

try {
  const {values,positionals} = parseArgs({allowPositionals:true,options:{
    request:{type:'string'}, response:{type:'string'},fail:{type:'boolean'}, help:{type:'boolean'}
  }})
  if (values.help) {
    console.log('node claims.mjs [--request REF:2:ZZ --response REF:2:ZZ] [--fail] file1.edi [file2.edi ...]')
    console.log('Check one partner and reporting window per run. Output contains counts and positions only.')
    console.log('Exit 0 = completed, 1 = invalid input, 2 = review needed with --fail.')
  } else {
    let remaining = 8388608
    if (!positionals.length || positionals.length > 32 || (values.fail && !(values.request && values.response))) throw Error()
    const files = positionals.map(f => {
      const stat = statSync(f)
      if (!stat.isFile() || (remaining -= stat.size) < 0) throw Error()
      return readFileSync(f,'utf8')
    })
    const summary = inspect(files,values)
    console.log(JSON.stringify(summary,null,2))
    if (values.fail && (!summary.requests || summary.withoutResponse.length || summary.withoutRequest.length ||
                        summary.missingKey.length || summary.ambiguous.length)) process.exitCode = 2
  }
} catch (e) {
  // Only surface fixed messages emitted by the parser. Keep raw paths and payloads out of logs.
  const reason = Number.isInteger(e.file) ? {error:e.message,file:e.file,segment:e.segment} :
    {error:'Check arguments and local file limits. Use --help for syntax.'}
  console.error(JSON.stringify(reason))
  process.exitCode = 1
}

