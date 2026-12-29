import fs from 'node:fs'
const file=new URL('../docs/PHASES.md',import.meta.url)
let src=fs.readFileSync(file,'utf8')
for(const arg of process.argv.slice(2)){
  const id=arg.slice(1)
  if(!/^\d+\.\d+$/.test(id)||!'~x!_'.includes(arg[0]))throw Error(arg)
  const key=new RegExp('^- \\[.\\] '+id.replace('.','\\.')+' ','m')
  if(!key.test(src))throw Error('Unknown task '+id)
  src=src.replace(key,'- ['+(arg[0]==='_'?' ':arg[0])+'] '+id+' ')
}
fs.writeFileSync(file,src)
