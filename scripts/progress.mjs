import { readFileSync, watchFile, unwatchFile } from 'node:fs'
import { emitKeypressEvents } from 'node:readline'
import { stdin, stdout } from 'node:process'
import { fileURLToPath } from 'node:url'

const tracker = fileURLToPath(new URL('../docs/PHASES.md', import.meta.url))
const live = stdin.isTTY && stdout.isTTY && !process.argv.includes('--once') && process.env.TERM !== 'dumb'
const color = stdout.isTTY && !('NO_COLOR' in process.env) && process.env.TERM !== 'dumb'
const paint = (style, s) => color ? `\x1b[${style}m${s}\x1b[0m` : String(s)
const mint = '38;5;79', amber = '38;5;221', rose = '38;5;204', gray = '38;5;245', sky = '38;5;111'
const states = {
  x: ['✓', 'verified', mint], '~': ['◆', 'active', amber],
  '!': ['!', 'blocked', rose], ' ': ['○', 'pending', gray],
}
const clip = (s, n) => s.length <= n ? s : s.slice(0, Math.max(n-1,0)) + '…'
const clamp = (n, min, max) => Math.min(max, Math.max(min,n))

function parse() {
  const names = new Map(), groups = new Map(), tasks = []
  const content = readFileSync(tracker, 'utf8').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,'')
  for (const line of content.split('\n')) {
    const heading = line.match(/^#{2,6}\s+(?:Phase\s+)?(\d+)[.:)]?\s+(.+)/i)
    if (heading) names.set(heading[1],heading[2].trim())
    const row = line.match(/^\s*[-*]\s+\[([xX~! ])\]\s+((\d+)\.\d+(?:\.\d+)*)\s+(.+)/)
    if (!row) continue
    const [, mark, id, phase, title] = row
    const task = { state:mark.toLowerCase(), id, title:title.trim() }
    if (!groups.has(phase)) groups.set(phase,[])
    groups.get(phase).push(task)
    tasks.push(task)
  }
  if (!tasks.length) throw Error('No phase tasks found in docs/PHASES.md')
  return { names, groups, tasks }
}

function meter(tasks, width) {
  const done = tasks.filter(t => t.state === 'x').length
  const filled = Math.floor(width * done / tasks.length)
  return paint(mint,'━'.repeat(filled)) + paint(gray,'─'.repeat(width-filled)) + ' ' +
    paint('1',done + '/' + tasks.length)
}

let offset = 0, page = 0, follow = true, failed = false
function frame() {
  const { names, groups, tasks } = parse()
  const width = live || stdout.isTTY ? (stdout.columns || 80)-1 : 110
  const height = live ? (stdout.rows || 24) : Infinity
  if (width < 32 || height < 7) return clip('Enlarge window · q quits',Math.max(width,1))
  const byState = key => tasks.filter(t => t.state === key)
  const pct = Math.floor(100 * byState('x').length / tasks.length)
  const heading = width >= 60 ? 'HEXFLIGHT   /   PRODUCTION' : 'HEXFLIGHT'
  const head = [
    paint('1;'+sky,heading) + paint('1',(pct+'%').padStart(width-heading.length)),
    meter(tasks,width - (2 * String(tasks.length).length + 2)),
  ]
  const summary = Object.entries(states).map(([key,[icon,label,tone]]) =>
    paint(tone,(width < 58 ? icon : label) + ' ' + byState(key).length))
  head.push(summary.join(width >= 64 ? '    ' : '  '))
  const active = [...byState('!'),...byState('~')]
  const slots = Math.min(active.length, Math.floor((height-6)/3))
  for (const {state,id,title} of active.slice(0,slots)) {
    const [icon,,tone] = states[state]
    head.push(paint(tone,clip(icon+' '+id+'  '+title,width)))
  }
  if (slots && slots < active.length) head.push(paint(gray,'  + '+(active.length-slots)+' more in the phases below'))
  const body = []
  let focus = 0
  for (const [phase, items] of groups) {
    if (items.includes(active[0])) focus = body.length
    const bar = clamp(Math.floor(width/5),6,24)
    const space = width - bar - 2 * String(items.length).length - 3
    const label = 'Phase ' + phase + (names.has(phase) ? '  '+names.get(phase) : '')
    body.push(paint('1;'+sky,clip(label,space).padEnd(space))+' '+meter(items,bar))
    for (const { state,id,title } of items) {
      const [icon,,tone] = states[state]
      const prefix = '  '+icon+' '+id+'  '
      let text = title
      while (text) {
        const room = Math.max(1,width-prefix.length)
        let end = text.length <= room ? text.length : text.lastIndexOf(' ',room)
        if (end <= 0) end = room
        body.push(paint(tone,text===title ? prefix : ' '.repeat(prefix.length)) +
          paint(state==='x' ? gray : state===' ' ? '39' : tone,text.slice(0,end)))
        text = text.slice(end).trimStart()
      }
    }
  }
  if (!live) return [...head,'',...body].join('\n')
  page = height - head.length - 1
  offset = clamp(follow ? focus : offset,0,Math.max(0,body.length-page))
  const rows = body.slice(offset,offset+page)
  while (rows.length < page) rows.push('')
  const range = (offset+1)+'–'+Math.min(offset+rows.length,body.length)+'/'+body.length
  const keys = width >= 68 ? '↑↓ scroll   PgUp/PgDn   f follow   q quit' : '↑↓  f auto  q quit'
  const mark = (follow && width >= 68 ? '● LIVE   ' : '') + range
  return [...head,...rows,paint(gray,keys+mark.padStart(width-keys.length))].join('\n')
}

function render() {
  let output
  try { output = frame(); failed = false }
  catch (error) { output = paint(rose,error.message); failed = true }
  stdout.write(live ? '\x1b[H'+output.split('\n').join('\x1b[K\r\n')+'\x1b[J' : output+'\n')
}

if (live) {
  const raw = stdin.isRaw
  process.once('exit',() => {
    stdin.setRawMode(raw)
    stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l')
  })
  function quit() {
    unwatchFile(tracker)
    stdin.pause()
    stdout.off('resize',render)
  }
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.once(signal,quit)
  stdout.write('\x1b[?1049h\x1b[?25l')
  stdin.setRawMode(true)
  emitKeypressEvents(stdin)
  stdin.on('keypress',(_,key) => {
    if (!key) return
    if (key.name === 'q' || key.name === 'escape' || (key.ctrl && ['c','d'].includes(key.name))) return quit()
    const moves = { up:-1, k:-1, down:1, j:1, pageup:-page, pagedown:page, home:-Infinity, end:Infinity }
    if (key.name === 'f') follow = true
    else if (Object.hasOwn(moves,key.name)) { follow = false; offset += moves[key.name] }
    else return
    render()
  })
  stdout.on('resize',render)
  watchFile(tracker,{interval:300},render)
}
render()
if (!live && failed) process.exitCode = 1
