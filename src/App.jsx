import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, Hit, HL, btn, byName, center, inside, txt } from './Canvas.jsx'
import { DPS, SHEETS } from './data.js'
import { LETTER_TO_R, summarise, clamp } from './logic.js'
import { useClips, useIntro } from './useClips.js'

const SL = Object.fromEntries(Object.entries(import.meta.glob('./slides/slide*.json', { eager: true })).map(([k, v]) => [k.match(/(slide\w*)\.json/)[1], v.default]))

const CALL = ['slide6', 'slideb', 'slide10', 'slide17', 'slide1e']
const DEC = ['slide7', 'slidec', 'slide12', 'slide18', 'slide21']
const CONS = [
  { A: 'slide8', B: 'slide9', C: 'slidea' },
  { A: 'slided', B: 'slidee', C: 'slidef' },
  { A: 'slide13', B: 'slide14', C: ['slide11', 'slide15', 'slide16'] },
  { A: 'slide19', B: ['slide1a', 'slide1b', 'slide1c'], C: 'slide1d' },
  { A: 'slide22', B: ['slide1f', 'slide23', 'slide24'], C: ['slide20', 'slide25', 'slide26'] },
]
const OUTC = { clear: 'slide27', mixed: 'slide28', rough: 'slide29' }
const PEOPLE = ['tom', 'anna', 'hiroshi', 'mike', 'priya', 'callum', 'laura']

const STORE = 'speakeasy-progress-v2'
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) } catch { return null } }
const save = (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* storage unavailable */ } }
const fresh = () => ({ screen: { name: 'title' }, R: [9, 9, 9, 9, 9], Ref: [false, false, false, false, false], meters: [50, 50, 50], before: [50, 50, 50], sel: 0, replayFromDebrief: false })

const setText = (e, t) => [{ ...e.text[0], s: [{ ...e.text[0].s[0], t }] }]
const near = (a, b) => Math.abs(a - b) < 2

function useScale() {
  const [s, setS] = useState(1)
  useEffect(() => {
    const f = () => setS(Math.min(window.innerWidth / 1280, window.innerHeight / 720))
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return s
}

// Who a speaking-highlight picture belongs to (the tile/avatar it covers)
function hlOwner(slide, e) {
  const nm = e.n.match(/^Speaking (\w+)/)
  if (nm) return nm[1].toLowerCase()
  const av = slide.el.find((a) => /^(Avatar|Tile|Initials|Name) /.test(a.n) && inside(center(a), e))
  return av ? av.n.split(' ')[1].toLowerCase() : null
}

// Shared call-screen modifiers: meters, captions toggle, speaker highlight, timed callouts
function callMod(slide, { meters, speaking, done, captions, showChange }) {
  const tracks = {}
  slide.el.forEach((e) => { const m = e.n.match(/^Meter track (\d)/); if (m) tracks[m[1]] = e })
  return (e) => {
    if (HL.has(e.img)) return hlOwner(slide, e) === speaking ? null : { hide: true }
    if (e.callout) return done ? null : { hide: true }
    if (e.n === 'Captions active background' && near(e.x, 588) && !captions) return { hide: true }
    let m = e.n.match(/^Meter value (\d)$/)
    if (m && meters) return { text: setText(e, String(meters[m[1] - 1])) }
    m = e.n.match(/^Meter level (\d)$/)
    if (m && meters && tracks[m[1]]) return { patch: { w: (tracks[m[1]].w * meters[m[1] - 1]) / 100 } }
    m = e.n.match(/^Meter change (\d)$/)
    if (m && !showChange) return { hide: true }
    return null
  }
}

export default function App() {
  const scale = useScale()
  const saved = useMemo(load, [])
  const [st, setSt] = useState(fresh)
  const [overlay, setOverlay] = useState(null)
  const [captions, setCaptions] = useState(true)
  const [toast, setToast] = useState('')
  const live = useRef(null)
  const go = (screen, patch = {}) => setSt((s) => ({ ...s, ...patch, screen }))
  useEffect(() => { if (st.screen.name !== 'title') save(st) }, [st])
  useEffect(() => { live.current?.focus() }, [st.screen])
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2600) }
  const sum = summarise(st.R, st.Ref)
  const { screen } = st

  const choose = (dp, letter) => {
    const o = DPS[dp].out[letter]
    const R = [...st.R]
    if (R[dp] === 9) R[dp] = LETTER_TO_R[letter] // only the FIRST answer counts
    const meters = st.meters.map((m, i) => clamp(m + o.delta[i]))
    const kind = typeof CONS[dp][letter] === 'string' ? 'conseq' : 'moment'
    go({ name: kind, dp, letter }, { R, meters, before: st.meters })
  }
  const tryAgain = (dp) => go({ name: 'decision', dp }, { meters: st.before })
  const next = (dp) => {
    if (st.replayFromDebrief) return go({ name: 'debrief' }, { replayFromDebrief: false })
    if (dp < 4) return go({ name: 'call', dp: dp + 1 })
    return go({ name: 'outcome' })
  }
  const restart = () => go({ name: 'call', dp: 0 }, { meters: [50, 50, 50], before: [50, 50, 50], replayFromDebrief: false })
  const common = { captions, flash, onHow: () => setOverlay('how'), onLeave: () => setOverlay('leave'), setCaptions }
  const vars = {
    Strong: sum.strong, RefLine: sum.refLine, PickNote: sum.pickNote,
    CallType: { clear: 'CLEAR CALL', mixed: 'MIXED CALL', rough: 'ROUGH CALL' }[sum.outcome],
    ...Object.fromEntries(sum.tags.map((t, i) => ['T' + (i + 1), t])),
    ...Object.fromEntries(sum.descs.map((t, i) => ['D' + (i + 1), t])),
  }
  const sub = (t) => t.replace(/%(\w+)%/g, (m, k) => (vars[k] !== undefined ? vars[k] : m))
  const d = screen.dp
  const L = screen.letter

  let body
  switch (screen.name) {
    case 'title': body = <Title canResume={!!(saved && saved.screen?.name !== 'title')} onStart={() => { setSt(fresh()); go({ name: 'reflection' }) }} onResume={() => setSt(saved)} />; break
    case 'reflection': body = <Reflection Ref={st.Ref} setRef={(Ref) => setSt((s) => ({ ...s, Ref }))} onBack={() => go({ name: 'title' })} onNext={() => go({ name: 'goals' })} />; break
    case 'goals': body = <Simple id="slide3" onBack={() => go({ name: 'reflection' })} onNext={() => go({ name: 'team' })} />; break
    case 'team': body = <Team onBack={() => go({ name: 'goals' })} onNext={() => go({ name: 'desk' })} />; break
    case 'desk': body = <Simple id="slide5" nextLabel="Join the call" onBack={() => go({ name: 'team' })} onNext={() => go({ name: 'call', dp: 0 })} />; break
    case 'call': body = <CallMoment key={'c' + d} id={CALL[d]} clips={DPS[d].call} runKey={'c' + d} meters={st.meters} worked={d === 0} onNext={() => go({ name: 'decision', dp: d })} onWorked={() => setOverlay('worked')} {...common} />; break
    case 'decision': body = <Decision key={'d' + d} id={DEC[d]} meters={st.meters} onChoose={(l) => choose(d, l)} {...common} />; break
    case 'conseq': body = <Consequence key={'q' + d + L} id={CONS[d][L]} clips={DPS[d].out[L].clips} runKey={'q' + d + L} meters={st.meters} before={st.before} onTry={() => tryAgain(d)} onNext={() => next(d)} {...common} />; break
    case 'moment': body = <CallMoment key={'m' + d + L} id={CONS[d][L][0]} clips={DPS[d].out[L].clips} runKey={'m' + d + L} meters={st.before} onNext={() => go({ name: 'chat', dp: d, letter: L })} {...common} />; break
    case 'chat': body = <Chat key={'h' + d} id={CONS[d][L][1]} meters={st.before} onNext={() => go({ name: 'chatcoach', dp: d, letter: L })} {...common} />; break
    case 'chatcoach': body = <Consequence key={'k' + d} id={CONS[d][L][2]} clips={[]} runKey={'k' + d} meters={st.meters} before={st.before} onTry={() => tryAgain(d)} onNext={() => next(d)} {...common} />; break
    case 'outcome': body = <Outcome id={OUTC[sum.outcome]} sub={sub} meters={st.meters} onMoves={() => go({ name: 'debrief' }, { sel: st.sel || sum.weak })} onReplay={() => (sum.outcome === 'clear' ? restart() : go({ name: 'retake' }))} />; break
    case 'debrief': body = <Debrief sub={sub} R={st.R} sel={st.sel} setSel={(sel) => setSt((s) => ({ ...s, sel }))} onReplay={(i) => go({ name: 'decision', dp: i }, { replayFromDebrief: true })} onNext={() => go({ name: 'jobaid' }, { sel: st.sel || sum.weak || 1 })} />; break
    case 'jobaid': body = <JobAid sel={st.sel || 1} flash={flash} onFinish={() => { flash('Thanks! Your answers were saved.'); go({ name: 'title' }) }} />; break
    case 'retake': body = <Retake sub={sub} onRetake={restart} onFinish={() => go({ name: 'jobaid' }, { sel: st.sel || sum.weak || 1 })} />; break
    default: body = null
  }

  return (
    <div className="viewport">
      <div className="stage" style={{ transform: `scale(${scale})` }}>
        <h1 className="sr-only" tabIndex={-1} ref={live}>{label(screen)}</h1>
        {body}
        {overlay === 'how' && <Overlay id="slide2d" label="How this works" onClose={() => setOverlay(null)} buttons={[['Got it', () => setOverlay(null)]]} close="Close button" />}
        {overlay === 'leave' && <Overlay id="slide2e" label="Leave the call?" onClose={() => setOverlay(null)} buttons={[['Stay on the call', () => setOverlay(null)], ['Leave and save', () => { save(st); window.location.reload() }]]} />}
        {overlay === 'worked' && <Worked onClose={() => setOverlay(null)} />}
        {toast && <Toast text={toast} />}
      </div>
    </div>
  )
}

function label(s) {
  const map = { title: 'SpeakEasy practice call', reflection: 'Reflection', goals: 'Your goals for this call', team: 'Meet the team', desk: "Laura's desk", outcome: 'Outcome', debrief: 'Debrief', jobaid: 'Take this with you', retake: 'Retake offer' }
  if (map[s.name]) return map[s.name]
  return `${DPS[s.dp].scene}: ${s.name === 'decision' ? 'your decision' : s.name === 'call' ? 'call in progress' : 'what happened'}`
}

/* ---------- intro screens ---------- */
function Title({ canResume, onStart, onResume }) {
  const s = SL.slide
  return (
    <Canvas slide={s}>
      <Hit r={btn(s.el, 'Start the call')} label="Start the call" onClick={onStart} />
      <Hit r={btn(s.el, 'Resume where you left off')} label="Resume where you left off" onClick={canResume ? onResume : onStart} />
    </Canvas>
  )
}

function Simple({ id, onBack, onNext, nextLabel = 'Continue' }) {
  const s = SL[id]
  return (
    <Canvas slide={s}>
      <Hit r={btn(s.el, 'Back')} label="Back" onClick={onBack} />
      <Hit r={btn(s.el, nextLabel)} label={nextLabel} onClick={onNext} />
    </Canvas>
  )
}

function Reflection({ Ref, setRef, onBack, onNext }) {
  const s = SL.slide2
  const boxes = s.el.filter((e) => e.k === 'checkBox').sort((a, b) => a.y - b.y)
  return (
    <Canvas slide={s} mod={(e) => (e.k === 'checkBox' ? { st: Ref[boxes.indexOf(e)] ? 'Selected' : 'Normal' } : null)}>
      {boxes.map((b, i) => (
        <button key={i} className="hit" role="checkbox" aria-checked={Ref[i]} aria-label={txt(b).trim()} style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: 8 }}
          onClick={() => setRef(Ref.map((v, j) => (j === i ? !v : v)))} />
      ))}
      <Hit r={btn(s.el, 'Back')} label="Back" onClick={onBack} />
      <Hit r={btn(s.el, 'Continue')} label="Continue" onClick={onNext} />
    </Canvas>
  )
}

const INTRO = { tom: 'VO-0-4-tom', anna: 'VO-0-4-anna', hiroshi: 'VO-0-4-hiroshi-full', mike: 'VO-0-4-mike-full', priya: 'VO-0-4-priya-full', callum: 'VO-0-4-callum-full' }

// Meet the team relied on Storyline's player Next button: reuse the Back/Continue buttons from the Goals slide
const NAV = SL.slide3.el.filter((e) => e.y >= 610)
function Team({ onBack, onNext }) {
  const s = useMemo(() => ({ ...SL.slide4, el: [...SL.slide4.el, ...NAV] }), [])
  const { playing, play } = useIntro()
  const [played, setPlayed] = useState({})
  const cards = useMemo(() => s.el.filter((e) => e.k === 'roundRect' && near(e.w, 260)).map((card) => {
    const inner = s.el.filter((e) => e !== card && inside(center(e), card))
    const nameEl = inner.filter((e) => e.text && e.k === 'textBox').sort((a, b) => a.y - b.y)[0]
    const name = nameEl ? txt(nameEl).trim() : ''
    const who = PEOPLE.find((p) => name.toLowerCase().startsWith(p))
    const button = inner.filter((e) => e.k === 'roundRect' && e.h < 40).sort((a, b) => a.y - b.y).pop()
    return { card, who, inner, button, name }
  }), [s])
  const mod = (e) => {
    const c = cards.find((k) => k.inner.includes(e))
    if (!c || !c.who || c.who === 'laura') return null
    if (played[c.who] && e.states && e.states.Played) return { st: 'Played' }
    if (playing === c.who && e === c.button) return { st: 'Selected' }
    return null
  }
  return (
    <Canvas slide={s} mod={mod}>
      {cards.filter((c) => c.who && c.who !== 'laura').map((c) => (
        <Hit key={c.who} r={c.button} label={`Play introduction from ${c.name}`} pressed={playing === c.who}
          onClick={() => { play(c.who, INTRO[c.who]); setPlayed((p) => ({ ...p, [c.who]: true })) }} />
      ))}
      <Hit r={btn(s.el, 'Back')} label="Back" onClick={onBack} />
      <Hit r={btn(s.el, 'Continue')} label="Continue" onClick={onNext} />
    </Canvas>
  )
}

/* ---------- call screens ---------- */
function Chrome({ s, onHow, onLeave, captions, setCaptions }) {
  const cap = s.el.find((e) => e.n === 'Captions active background' && near(e.x, 588))
  return (
    <>
      <Hit r={btn(s.el, 'How this works')} label="How this works" onClick={onHow} />
      {cap && <Hit r={cap} label="Captions" pressed={captions} onClick={() => setCaptions(!captions)} />}
      <Hit r={byName(s.el, 'Button Leave')} label="Leave the call" onClick={onLeave} />
    </>
  )
}

function Caption({ text, on }) {
  return on && text ? <div className="cc" aria-hidden="true">{text}</div> : null
}

function CallMoment({ id, clips, runKey, meters, captions, flash, worked, onNext, onWorked, ...rest }) {
  const s = SL[id]
  const { speaking, caption, done, replayLast } = useClips(clips, runKey)
  const [tr, setTr] = useState(false)
  const nextLabel = btn(s.el, 'Your turn') ? 'Your turn' : btn(s.el, 'See what happens') ? 'See what happens' : null
  // Slides without a button (e.g. 4.3B) moved on automatically when their timeline ended
  useEffect(() => { if (!nextLabel && done) { const t = setTimeout(onNext, 1200); return () => clearTimeout(t) } }, [nextLabel, done, onNext])
  return (
    <Canvas slide={s} mod={callMod(s, { meters, speaking, done, captions })} layer={tr ? ['Transcript'] : null}>
      <Hit r={btn(s.el, 'Replay')} label="Replay the last line" onClick={() => { replayLast(); flash('Replaying the last line…') }} />
      <Hit r={btn(s.el, 'Transcript')} label="Transcript" pressed={tr} onClick={() => setTr(!tr)} />
      {worked && <Hit r={btn(s.el, 'How did Hiroshi do it?')} label="How did Hiroshi do it?" onClick={onWorked} />}
      {nextLabel && <Hit r={btn(s.el, nextLabel)} label={nextLabel} onClick={onNext} />}
      <Chrome s={s} captions={captions} {...rest} />
      <Caption text={caption} on={captions} />
    </Canvas>
  )
}

function Decision({ id, meters, captions, onChoose, ...rest }) {
  const s = SL[id]
  const [hover, setHover] = useState(null)
  const [picked, setPicked] = useState(null)
  const base = callMod(s, { meters, captions, done: true })
  const mod = (e) => {
    const m = e.n.match(/^Choice ([ABC])$/)
    if (m) return { st: picked === m[1] ? 'Down' : hover === m[1] ? 'Hover' : 'Normal' }
    return base(e)
  }
  return (
    <Canvas slide={s} mod={mod}>
      {['A', 'B', 'C'].map((l) => {
        const r = byName(s.el, 'Choice ' + l)
        const t = byName(s.el, `Choice ${l} text`)
        return r && (
          <button key={l} className="hit" aria-label={`${l}: ${t ? txt(t) : ''}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 10 }}
            onMouseEnter={() => setHover(l)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(l)} onBlur={() => setHover(null)}
            onClick={() => { setPicked(l); setTimeout(() => onChoose(l), 200) }} />
        )
      })}
      <Chrome s={s} captions={captions} {...rest} />
    </Canvas>
  )
}

function Consequence({ id, clips, runKey, meters, captions, onTry, onNext, ...rest }) {
  const s = SL[id]
  const { speaking, caption } = useClips(clips, runKey)
  const tryT = s.el.find((e) => e.text && /^Try again/.test(txt(e).trim()))
  const contT = s.el.find((e) => e.text && /^Continue/.test(txt(e).trim()))
  return (
    <Canvas slide={s} mod={callMod(s, { meters, speaking, done: true, captions, showChange: true })}>
      {tryT && <Hit r={btn(s.el, txt(tryT).trim())} label={txt(tryT).trim()} onClick={onTry} />}
      {contT && <Hit r={btn(s.el, txt(contT).trim())} label={txt(contT).trim()} onClick={onNext} />}
      <Chrome s={s} captions={captions} {...rest} />
      <Caption text={caption} on={captions} />
    </Canvas>
  )
}

function Chat({ id, meters, captions, onNext, ...rest }) {
  const s = SL[id]
  useEffect(() => { const t = setTimeout(onNext, 5000); return () => clearTimeout(t) }, [onNext])
  return (
    <Canvas slide={s} mod={callMod(s, { meters, captions, done: true })}>
      <Hit r={byName(s.el, 'Chat panel')} className="plain" label="Continue to the coach's feedback" onClick={onNext} />
      <Chrome s={s} captions={captions} {...rest} />
    </Canvas>
  )
}

/* ---------- after the call ---------- */
function Outcome({ id, sub, meters, onMoves, onReplay }) {
  const s = SL[id]
  const tracks = {}
  s.el.forEach((e) => { const m = e.n.match(/^Meter track (\d)/); if (m) tracks[m[1]] = e })
  const mod = (e) => {
    let m = e.n.match(/^Meter value (\d)$/)
    if (m) return { text: setText(e, String(meters[m[1] - 1])) }
    m = e.n.match(/^Meter fill (\d)$/)
    if (m && tracks[m[1]]) return { patch: { w: (tracks[m[1]].w * meters[m[1] - 1]) / 100 } }
    return null
  }
  return (
    <Canvas slide={s} sub={sub} mod={mod}>
      <Hit r={byName(s.el, 'Button See your moves')} label="See your moves" onClick={onMoves} />
      <Hit r={byName(s.el, 'Button Replay the call')} label="Replay the call" onClick={onReplay} />
    </Canvas>
  )
}

function Debrief({ sub, R, sel, setSel, onReplay, onNext }) {
  const s = SL.slide2a
  const mod = (e) => {
    let m = e.n.match(/^Result tag (\d)$/)
    if (m) {
      const i = m[1] - 1
      if (e.states.Weak) return { st: R[i] > 0 ? 'Weak' : 'Normal' }
      if (e.states.Good) return { st: R[i] === 0 ? 'Good' : 'Normal' }
    }
    m = e.n.match(/^(Commit option|Radio) (\d)$/)
    if (m) return { st: sel === +m[2] ? 'Selected' : 'Normal' }
    if (e.n === 'Callback phrase') return { patch: { x: 940, w: 252, h: 44, y: 157 } }
    if (e.text && txt(e).includes('%PickNote%')) return { patch: { x: 940, w: 252, y: 157, h: 44, va: 'm', pad: [8, 2, 8, 2], text: e.text.map((b) => ({ ...b, align: 'center' })) } }
    return null
  }
  const getBtn = s.el.find((e) => e.n.startsWith('Button Get my Phrase'))
  return (
    <Canvas slide={s} sub={sub} mod={mod}>
      {[2, 4].map((n) => <Hit key={n} r={byName(s.el, 'Replay button ' + n)} label={`Replay decision ${n}`} onClick={() => onReplay(n - 1)} />)}
      <div role="radiogroup" aria-label="Which one move will you use on your next real call?">
        {[1, 2, 3, 4, 5].map((n) => {
          const r = byName(s.el, 'Commit option ' + n)
          const t = s.el.find((e) => e.text && e.k === 'textBox' && inside(center(e), r))
          return <button key={n} role="radio" aria-checked={sel === n} className="hit" aria-label={t ? txt(t).trim() : String(n)} style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: 8 }} onClick={() => setSel(n)} />
        })}
      </div>
      <Hit r={getBtn} label="Get my Phrase Sheet" onClick={onNext} />
    </Canvas>
  )
}

function JobAid({ sel, flash, onFinish }) {
  const s = SL.slide2b
  const [poll, setPoll] = useState({})
  // The five rows are re-spaced evenly (53px apart) so the highlight fits every row the same way
  const ORIG = [209, 271, 331, 391, 431]
  const rowOf = (y) => ORIG.findIndex((r) => near(r, y))
  const rowY = (i) => 207 + 53 * i
  const groups = { Relevance: 'rel', Confidence: 'conf', Ease: 'ease' }
  const opts = s.el.filter((o) => /^(Relevance|Confidence|Ease) /.test(o.n))
  const isOn = (o) => { const g = o.n.split(' ')[0]; return poll[groups[g]] === o.n.slice(g.length + 1) }
  const mod = (e) => {
    if (e.n === 'Your move highlight') return { patch: { y: rowY(sel - 1) - 8, h: 50 } }
    if (near(e.x, 95) && near(e.y, 231) && txt(e).trim() === 'Your move') return { patch: { y: rowY(sel - 1) + 22 } }
    if (e.k === 'textBox' && (near(e.x, 95) || near(e.x, 221)) && rowOf(e.y) >= 0) return { patch: { y: rowY(rowOf(e.y)) } }
    if (opts.includes(e) && isOn(e)) return { patch: { fill: '#1F2A44', line: '#1F2A44' } }
    if (e.k === 'textBox') {
      const o = opts.find((x) => inside(center(e), x))
      if (o && isOn(o)) return { text: e.text.map((b) => ({ ...b, s: b.s.map((sp) => ({ ...sp, c: '#FFFFFF' })) })) }
    }
    return null
  }
  const dl = s.el.find((e) => e.n.startsWith('Button Download'))
  return (
    <Canvas slide={s} mod={mod}>
      {dl && <a className="hit" href={`/sheets/${SHEETS[sel - 1]}`} download aria-label="Download Phrase Sheet (PDF)" onClick={() => flash('Phrase sheet downloaded (PDF)')} style={{ left: dl.x, top: dl.y, width: dl.w, height: dl.h, borderRadius: 8 }} />}
      {Object.entries(groups).map(([g, k]) => (
        <div key={g} role="radiogroup" aria-label={g}>
          {opts.filter((e) => e.n.startsWith(g + ' ')).map((e) => {
            const v = e.n.slice(g.length + 1)
            return <button key={v} role="radio" aria-checked={poll[k] === v} aria-label={v} className="hit" style={{ left: e.x, top: e.y, width: e.w, height: e.h, borderRadius: 8 }} onClick={() => setPoll({ ...poll, [k]: v })} />
          })}
        </div>
      ))}
      <Hit r={s.el.find((e) => e.n.startsWith('Button Submit'))} label="Submit and finish" onClick={() => { try { localStorage.setItem('speakeasy-poll', JSON.stringify(poll)) } catch { /* ignore */ } onFinish() }} />
    </Canvas>
  )
}

function Retake({ sub, onRetake, onFinish }) {
  const s = SL.slide2c
  return (
    <Canvas slide={s} sub={sub}>
      <Hit r={byName(s.el, 'Button Retake the call')} label="Retake the call" onClick={onRetake} />
      <Hit r={byName(s.el, 'Button Finish now')} label="Finish now" onClick={onFinish} />
    </Canvas>
  )
}

/* ---------- overlays ---------- */
function useEsc(onClose) {
  useEffect(() => {
    const prev = document.activeElement
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); prev?.focus?.() }
  }, [onClose])
}

function Overlay({ id, label, onClose, buttons, close }) {
  const s = SL[id]
  useEsc(onClose)
  const ref = useRef(null)
  useEffect(() => { ref.current?.querySelector('button')?.focus() }, [])
  const mod = (e) => (e.y < 0 ? { hide: true } : e.n === 'Scrim' ? { patch: { fill: 'rgba(10,12,16,0.62)', line: null } } : null)
  return (
    <div className="ovl" role="dialog" aria-modal="true" aria-label={label} ref={ref}>
      <Canvas slide={s} bg={false} mod={mod}>
        {buttons.map(([t, fn]) => <Hit key={t} r={btn(s.el, t)} label={t} onClick={fn} />)}
        {close && <Hit r={byName(s.el, close)} label="Close" onClick={onClose} />}
      </Canvas>
    </div>
  )
}

function Worked({ onClose }) {
  const s = SL.slide6
  useEsc(onClose)
  const ref = useRef(null)
  useEffect(() => { ref.current?.querySelector('button')?.focus() }, [])
  const layer = s.layers.find((l) => l.name === 'How did Hiroshi do it')
  return (
    <div className="ovl" role="dialog" aria-modal="true" aria-label="How did Hiroshi do it?" ref={ref}>
      <Canvas slide={{ ...s, el: [] }} bg={false} layer={['How did Hiroshi do it']} layerMod={(e) => (e.w >= 1279 && e.h >= 719 ? { patch: { fill: 'rgba(10,12,16,0.62)', line: null } } : null)}>
        <Hit r={btn(layer.el, 'Got it')} label="Got it" onClick={onClose} />
      </Canvas>
    </div>
  )
}

function Toast({ text }) {
  const s = SL.slide2f
  const t = s.el.find((e) => e.text && txt(e).trim() === text)
  const box = t && s.el.filter((e) => e.k === 'roundRect' && inside(center(t), e)).sort((a, b) => a.w * a.h - b.w * b.h)[0]
  if (!box) return <div className="toast show" role="status">{text}</div>
  const dy = 66 - box.y
  const els = s.el.filter((e) => inside(center(e), box)).map((e) => ({ ...e, y: e.y + dy }))
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <Canvas slide={{ ...s, el: els }} bg={false} />
    </div>
  )
}
