import assert from 'node:assert/strict'
import {inspect} from './pairs.mjs'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const keys={request:'REF:2:ZZ',response:'REF:2:AA'}
const a='ST*844*0001~REF*ZZ*PRIVATE-A~SE*3*0001~'
const b='ST*849*0201~REF*AA*PRIVATE-A~SE*3*0201~'
const c='ST*844*0002~REF*ZZ*PRIVATE-B~SE*3*0002~'
const ack='ST*997*0019~AK1*RA*1~SE*3*0019~'
const head='ISA*00*          *00*          *ZZ*SENDER         *ZZ*RECEIVER       *261201*1200*^*00501*000000001*0*T*:~'
const envelope=head+'GS*RA*S*R*20261201*1200*1*X*005010~'+a+c+'GE*2*1~IEA*1*000000001~'
const report=inspect([envelope,b,ack],keys)
assert.deepEqual(report.withoutResponse,[{file:1,segment:6}])
assert.equal(report.pairs,1)
assert.equal(report.acknowledgments,1)
assert.ok(!JSON.stringify(report).includes('PRIVATE'))
assert.equal(inspect([ack,a],keys).withoutResponse.length,1)
assert.equal(inspect([a,b,b],keys).ambiguous.length,1)
assert.equal(inspect([a,a,b],keys).ambiguous.length,1)
assert.equal(inspect([a+b],keys).pairs,1)
assert.equal(inspect([a+b]).matching,false)
assert.equal(inspect([b],keys).withoutRequest.length,1)
assert.equal(inspect([b.replace('AA','GG')],keys).missingKey.length,1)
assert.equal(inspect([a.replace('SE*3','REF*ZZ*B~SE*4')],keys).missingKey.length,1)
assert.equal(inspect([a.replace('SE*3','REF*ZZ*PRIVATE-A~SE*4')],keys).withoutResponse.length,1)
assert.equal(inspect([envelope.replaceAll('*','|').replaceAll('~','!\r\n')],keys).requests,2)
assert.equal(inspect([a.replace('PRIVATE-A','__proto__'),b.replace('PRIVATE-A','__proto__')],keys).pairs,1)
for(const text of [envelope.slice(0,-1),envelope.slice(0,-16),envelope.replace('GE*2','GE*1'),
  envelope.replace('IEA*1','IEA*2'),envelope.replace('GE*2*1','GE*2*2'),envelope.replace('^','*'),
  envelope.replace('IEA*1*000000001','IEA*1*000000002'),a+a,a.replace('SE*3','SE*4'),
  a.replace('SE*3*0001','SE*3*9999'),head+a,a.replace('REF','BIN'),'~','','ST*844*0001~',a+envelope]) {
  assert.throws(()=>inspect([text],keys))
}
assert.throws(()=>inspect([a],{request:'REF:2'}))
assert.throws(()=>inspect([a],{...keys,response:'ST:2'}))
assert.throws(()=>inspect(Array(33).fill(a)))
const path=mkdtempSync(join(tmpdir(),'pairs-'))
try {
  const request=join(path,'PRIVATE-A.edi'), response=join(path,'PRIVATE-B.edi')
  const call=(...files)=>spawnSync(process.execPath,['claims.mjs','--request',keys.request,'--response',keys.response,'--fail',...files],{encoding:'utf8'})
  writeFileSync(request,a)
  writeFileSync(response,b)
  assert.equal(call(request,response).status,0)
  assert.equal(call(request).status,2)
  assert.equal(call(response).status,2)
  writeFileSync(response,b.slice(0,-2))
  const error=call(request,response)
  assert.equal(error.status,1)
  assert.doesNotMatch(error.stderr,/PRIVATE/)
  assert.doesNotMatch(call(join(path,'PRIVATE-missing')).stderr,/PRIVATE/)
} finally {rmSync(path,{recursive:true,force:true})}
console.log('Envelope checks, matching, redaction and CLI exit codes passed.')

