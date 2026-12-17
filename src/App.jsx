import { useEffect, useMemo, useRef, useState } from 'react'
import { PEOPLE, ORDER, NOTES, REFLECTION, MOVES, MOVE_SHORT, JOB_AID, SHEETS, DPS, OUTCOMES } from './data.js'
import { LETTER_TO_R, summarise, clamp } from './logic.js'
import { useClips, useIntro } from './useClips.js'

const STORE = 'speakeasy-progress-v1'
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) } catch { return null } }
const save = (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)) } catch { /* storage unavailable */ } }

const Icon = ({ n, size = 20, alt = '' }) => <img src={`/icons/${n}.svg`} width={size} height={size} alt={alt} aria-hidden={alt ? undefined : true} />

function useStageScale() {
  const [s, setS] = useState(1)
  useEffect(() => {
    const f = () => setS(Math.min(window.innerWidth / 1280, window.innerHeight / 720))
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return s
}

const fresh = () => ({ screen: { name: 'title' }, R: [9, 9, 9, 9, 9], Ref: [false, false, false, false, false], meters: [50, 50, 50], sel: 0, replayFromDebrief: false })

export default function App() {
  const scale = useStageScale()
  const saved = useMemo(load, [])
  const [st, setSt] = useState(fresh)
  const [overlay, setOverlay] = useState(null) // 'how' | 'leave' | 'worked'
  const [captions, setCaptions] = useState(true)
  const [toast, setToast] = useState('')
  const prevMeters = useRef([50, 50, 50])
  const live = useRef(null)

  const go = (screen, patch = {}) => setSt((s) => ({ ...s, ...patch, screen }))
  useEffect(() => { if (st.screen.name !== 'title') save(st) }, [st])
  useEffect(() => { live.current?.focus() }, [st.screen])
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2600) }

  const sum = summarise(st.R, st.Ref)
  const { screen } = st

  // --- navigation helpers
  const choose = (dp, letter) => {
    prevMeters.current = st.meters
    const o = DPS[dp].out[letter]
    const R = [...st.R]
    if (R[dp] === 9) R[dp] = LETTER_TO_R[letter] // only the FIRST answer counts
    const meters = st.meters.map((m, i) => clamp(m + o.delta[i]))
    go({ name: o.kind === 'chat' ? 'moment' : 'conseq', dp, letter }, { R, meters, before: st.meters })
  }
  const tryAgain = (dp) => go({ name: 'decision', dp }, { meters: st.before || st.meters })
  const next = (dp) => {
    if (st.replayFromDebrief) return go({ name: 'debrief' }, { replayFromDebrief: false })
    if (dp < 4) return go({ name: 'call', dp: dp + 1 })
    return go({ name: 'outcome' })
  }
  const restartCall = () => go({ name: 'call', dp: 0 }, { meters: [50, 50, 50], replayFromDebrief: false })

  let body
  switch (screen.name) {
    case 'title': body = <Title saved={saved && saved.screen?.name !== 'title' ? saved : null} onStart={() => { setSt(fresh()); go({ name: 'reflection' }) }} onResume={() => setSt(saved)} />; break
    case 'reflection': body = <Reflection Ref={st.Ref} setRef={(Ref) => setSt((s) => ({ ...s, Ref }))} onBack={() => go({ name: 'title' })} onNext={() => go({ name: 'goals' })} />; break
    case 'goals': body = <Goals onBack={() => go({ name: 'reflection' })} onNext={() => go({ name: 'team' })} />; break
    case 'team': body = <Team onBack={() => go({ name: 'goals' })} onNext={() => go({ name: 'desk' })} />; break
    case 'desk': body = <Desk onBack={() => go({ name: 'team' })} onNext={() => go({ name: 'call', dp: 0 })} />; break
    case 'call': body = <CallMoment key={'c' + screen.dp} dp={screen.dp} meters={st.meters} captions={captions} onYourTurn={() => go({ name: 'decision', dp: screen.dp })} onWorked={() => setOverlay('worked')} flash={flash} />; break
    case 'decision': body = <Decision key={'d' + screen.dp} dp={screen.dp} meters={st.meters} onChoose={(l) => choose(screen.dp, l)} />; break
    case 'conseq': body = <Consequence key={'q' + screen.dp + screen.letter} dp={screen.dp} letter={screen.letter} meters={st.meters} before={st.before} captions={captions} onTry={() => tryAgain(screen.dp)} onNext={() => next(screen.dp)} />; break
    case 'moment': body = <ChatMoment key={'m' + screen.dp + screen.letter} dp={screen.dp} letter={screen.letter} meters={st.before} captions={captions} flash={flash} onNext={() => go({ name: 'chat', dp: screen.dp, letter: screen.letter })} />; break
    case 'chat': body = <ChatScreen key={'h' + screen.dp} dp={screen.dp} letter={screen.letter} meters={st.meters} before={st.before} coach={screen.coach} onShowCoach={() => go({ ...screen, coach: true })} onTry={() => tryAgain(screen.dp)} onNext={() => next(screen.dp)} />; break
    case 'outcome': body = <Outcome sum={sum} meters={st.meters} onMoves={() => go({ name: 'debrief' }, { sel: st.sel || sum.weak })} onReplay={() => (sum.outcome === 'clear' ? restartCall() : go({ name: 'retake' }))} />; break
    case 'debrief': body = <Debrief sum={sum} R={st.R} sel={st.sel} setSel={(sel) => setSt((s) => ({ ...s, sel }))} onReplay={(i) => go({ name: 'decision', dp: i }, { replayFromDebrief: true })} onNext={() => go({ name: 'jobaid' })} />; break
    case 'jobaid': body = <JobAid sel={st.sel} flash={flash} onFinish={() => { flash('Thanks! Your answers were saved.'); go({ name: 'title' }) }} />; break
    case 'retake': body = <Retake sum={sum} onRetake={restartCall} onFinish={() => go({ name: 'debrief' }, { sel: st.sel || sum.weak })} />; break
    default: body = null
  }

  const inCall = ['call', 'decision', 'conseq', 'moment', 'chat'].includes(screen.name)
  return (
    <div className="viewport">
      <div className="stage" style={{ transform: `scale(${scale})` }}>
        <h1 className="sr-only" tabIndex={-1} ref={live}>{screenLabel(screen)}</h1>
        {inCall ? (
          <CallChrome onHow={() => setOverlay('how')} onLeave={() => setOverlay('leave')} captions={captions} setCaptions={setCaptions}>{body}</CallChrome>
        ) : body}
        {overlay === 'how' && <HowItWorks onClose={() => setOverlay(null)} />}
        {overlay === 'worked' && <Worked onClose={() => setOverlay(null)} />}
        {overlay === 'leave' && <LeaveDialog onStay={() => setOverlay(null)} onLeave={() => { save(st); setOverlay(null); window.location.reload() }} />}
        <div className={'toast' + (toast ? ' show' : '')} role="status" aria-live="polite">{toast}</div>
      </div>
    </div>
  )
}

function screenLabel(s) {
  const map = { title: 'SpeakEasy practice call', reflection: 'Reflection', goals: 'Your goals', team: 'Meet the team', desk: "Laura's desk", outcome: 'Outcome', debrief: 'Debrief', jobaid: 'Take this with you', retake: 'Retake offer' }
  if (map[s.name]) return map[s.name]
  const d = DPS[s.dp]
  return `${d.scene}: ${s.name === 'decision' ? 'your decision' : s.name === 'call' ? 'call in progress' : 'what happened'}`
}

/* ---------------- Cream screens ---------------- */
function Title({ saved, onStart, onResume }) {
  return (
    <div className="cream title">
      <div className="eyebrow">SPEAKEASY · PRACTICE CALL</div>
      <h2 className="hero-h">Speak Up on<br />Global Calls.</h2>
      <p className="hero-p">A 15-minute practice call with an international team.<br />Make five decisions and see what happens.<br />Leave with phrases you can use tomorrow.</p>
      <div className="row gap">
        <button className="btn navy" onClick={onStart}>Start the call <Icon n="course-arrow-right-white" size={18} /></button>
        <button className="btn ghost" onClick={onResume} disabled={!saved}><Icon n="course-replay-ink" size={18} /> Resume where you left off</button>
      </div>
      <img className="hero-img" src="/img/hero.jpg" alt="A laptop on a desk showing a video call with seven colleagues" />
      <p className="disclose">Meridian Group and Project Atlas are fictional. Voices are AI-generated.</p>
    </div>
  )
}

function Reflection({ Ref, setRef, onBack, onNext }) {
  return (
    <div className="cream page">
      <div className="eyebrow">BEFORE THE CALL</div>
      <h2 className="page-h">Think about your last call in English.<br />When did it get hard?</h2>
      <p className="page-p">Choose any that apply. There are no wrong answers, and this isn't scored.</p>
      <fieldset className="checks">
        <legend className="sr-only">Moments that felt hard</legend>
        {REFLECTION.map((r, i) => (
          <label key={i} className={'check' + (Ref[i] ? ' on' : '')}>
            <input type="checkbox" checked={Ref[i]} onChange={() => setRef(Ref.map((v, j) => (j === i ? !v : v)))} />
            <span className="box" aria-hidden="true">{Ref[i] && <Icon n="course-check-white" size={14} />}</span>{r}
          </label>
        ))}
      </fieldset>
      <Footer onBack={onBack} onNext={onNext} />
    </div>
  )
}

function Footer({ onBack, onNext, nextLabel = 'Continue' }) {
  return (
    <div className="footer">
      {onBack ? <button className="link" onClick={onBack}>← Back</button> : <span />}
      <button className="btn navy" onClick={onNext}>{nextLabel} <Icon n="course-arrow-right-white" size={18} /></button>
    </div>
  )
}

function Goals({ onBack, onNext }) {
  const goals = [
    ['Report your status clearly', 'Main point first, then where you are and what you need.'],
    ["Check what you don't understand", 'Ask, paraphrase or buy time instead of guessing.'],
    ['Protect the project', 'Raise risks and confirm actions before the call ends.'],
  ]
  const meters = [
    ['course-understanding-ink', 'Shared understanding', 'Do people understand you, and do you understand them?'],
    ['course-credibility-ink', 'Your credibility', 'Do people trust what you say and what you promise?'],
    ['course-risk-ink', 'Project on track', 'Is the project still on time, with its risks known?'],
  ]
  return (
    <div className="cream page">
      <div className="eyebrow">BEFORE THE CALL</div>
      <h2 className="page-h">Your goals for this call</h2>
      <p className="page-p narrow">Here are three things to do when it's your turn to speak. The three meters on the call show how you're doing.</p>
      <ol className="goals">
        {goals.map(([h, p], i) => <li key={i}><span className="num">{i + 1}</span><div><b>{h}</b><p>{p}</p></div></li>)}
      </ol>
      <aside className="meters-card">
        <div className="label">THE THREE METERS</div>
        {meters.map(([ic, h, p]) => (
          <div key={h} className="mc-row">
            <div className="mc-top"><Icon n={ic} size={18} /><b>{h}</b><span>50</span></div>
            <div className="bar"><i style={{ width: '50%' }} /></div>
            <p>{p}</p>
          </div>
        ))}
        <p className="note">All three start at 50. Higher is better. They change after each decision.</p>
      </aside>
      <Footer onBack={onBack} onNext={onNext} />
    </div>
  )
}

function Avatar({ who, size = 56 }) {
  return <img className="avatar" src={`/img/${who}.png`} width={size} height={size} alt="" />
}

function Team({ onBack, onNext }) {
  const { playing, play } = useIntro()
  return (
    <div className="cream page">
      <h2 className="page-h">Meet the team</h2>
      <p className="page-p">Select each person to hear them introduce themselves. You'll hear these voices on the call.</p>
      <div className="team">
        {ORDER.map((k) => {
          const p = PEOPLE[k]
          return (
            <div key={k} className={'tcard' + (k === 'laura' ? ' you' : '') + (playing === k ? ' playing' : '')}>
              <Avatar who={k} size={52} />
              <div>
                <b>{p.name}</b>
                <div className="role">{p.role}</div>
                <div className="acc">{p.accent}</div>
                {p.intro ? (
                  <button className="pill" onClick={() => play(k, p.intro)} aria-label={`Play intro from ${p.name}`}>
                    <Icon n="course-play-ink" size={14} /> {playing === k ? 'Playing…' : 'Play intro'}
                  </button>
                ) : <span className="you-tag">You</span>}
              </div>
            </div>
          )
        })}
      </div>
      <Footer onBack={onBack} onNext={onNext} />
    </div>
  )
}

function Desk({ onBack, onNext }) {
  return (
    <div className="cream page">
      <div className="eyebrow">SCENE 1 · TUESDAY, 9:00 IN MILAN</div>
      <h2 className="page-h big">You are Laura.</h2>
      <p className="page-p narrow">In a minute you'll join the weekly project call and give the Milan update. Read your notes first. They stay open during the call, under "My notes".</p>
      <div className="desk-tag">Project Atlas · Weekly status · 7 people · 4 countries</div>
      <div className="desk-notes"><Notes /></div>
      <Footer onBack={onBack} onNext={onNext} nextLabel="Join the call" />
    </div>
  )
}

/* ---------------- Call chrome ---------------- */
function CallChrome({ children, onHow, onLeave, captions, setCaptions }) {
  return (
    <div className="call">
      <header className="call-top">
        <div><b>Project Atlas | Weekly Status</b><span>12:40 · 7 participants</span></div>
        <button className="how" onClick={onHow}><Icon n="course-why-ink" size={16} /> How this works</button>
      </header>
      {children}
      <footer className="call-bar">
        <div className="meet"><b>Meridian Meet</b><span>Project Atlas · weekly status</span></div>
        <div className="bar-btns">
          <span className="bb" aria-hidden="true"><Icon n="app-mic-white" />Mic</span>
          <span className="bb" aria-hidden="true"><Icon n="app-camera-white" />Camera</span>
          <button className={'bb' + (captions ? ' on' : '')} aria-pressed={captions} onClick={() => setCaptions(!captions)}><Icon n="app-captions-white" />Captions</button>
          <span className="bb" aria-hidden="true"><Icon n="app-raise-hand-white" />Raise hand</span>
          <span className="bb" aria-hidden="true"><Icon n="app-chat-white" />Chat</span>
          <span className="bb" aria-hidden="true"><Icon n="app-people-white" />People (7)</span>
        </div>
        <button className="leave" onClick={onLeave}><Icon n="app-leave-white" size={18} /> Leave</button>
      </footer>
    </div>
  )
}

function Notes() {
  return (
    <section className="notes" aria-label="My notes">
      <h3><Icon n="course-notes-ink" size={16} /> My notes</h3>
      <ul>{NOTES.map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  )
}

function Meters({ values, before }) {
  const labels = [['course-understanding-ink', 'Shared understanding'], ['course-credibility-ink', 'Your credibility'], ['course-risk-ink', 'Project on track']]
  return (
    <section className="meters" aria-label="Meters">
      {labels.map(([ic, l], i) => {
        const d = before ? values[i] - before[i] : null
        return (
          <div key={l} className="meter">
            <div className="m-top"><Icon n={ic} size={15} /><span>{l}</span><b>{values[i]}</b></div>
            <div className="bar"><i style={{ width: values[i] + '%' }} /></div>
            {d !== null && <div className={'m-change ' + (d > 0 ? 'up' : d < 0 ? 'down' : '')}>{d > 0 ? `▲ ${d} higher` : d < 0 ? `▼ ${-d} lower` : 'No change'}</div>}
          </div>
        )
      })}
    </section>
  )
}

function Side({ meters, before }) {
  return <div className="side"><Notes /><Meters values={meters} before={before} /></div>
}

function Tiles({ speaking, compact }) {
  return (
    <div className={'tiles' + (compact ? ' compact' : '')}>
      {ORDER.map((k) => (
        <div key={k} className={'tile' + (speaking === k ? ' speaking' : '')}>
          {speaking === k && <span className="spk" aria-hidden="true"><Icon n="app-speaking-white" size={16} /></span>}
          <Avatar who={k} size={compact ? 44 : 60} />
          <span className="tname">{compact ? `${PEOPLE[k].short}${k === 'laura' ? ' (you)' : ''} · ${PEOPLE[k].city}` : `${PEOPLE[k].name}${k === 'laura' ? ' (you)' : ''} · ${PEOPLE[k].city}`}</span>
        </div>
      ))}
    </div>
  )
}

function Caption({ text, on }) {
  return <div className="caption" aria-live="off">{on && text ? text : ''}</div>
}

function Transcript({ lines, onClose }) {
  return (
    <aside className="transcript" aria-label="Transcript">
      <div className="tr-head"><h3>Transcript</h3><button className="x" onClick={onClose} aria-label="Close transcript"><Icon n="course-close-ink" size={18} /></button></div>
      {lines.map(([who, t], i) => <p key={i}><b>{who}</b>{t}</p>)}
      <p className="tr-note">The transcript shows everything said so far. It updates as the call goes on.</p>
    </aside>
  )
}

function CallMoment({ dp, meters, captions, onYourTurn, onWorked, flash }) {
  const d = DPS[dp]
  const { speaking, caption, done, replayLast } = useClips(d.call, dp)
  const [tr, setTr] = useState(false)
  return (
    <main className="call-body">
      <Side meters={meters} />
      <Tiles speaking={speaking} />
      {tr && <Transcript lines={d.transcript} onClose={() => setTr(false)} />}
      <div className="actions">
        <button className="cbtn" onClick={() => { replayLast(); flash('Replaying the last line…') }}><Icon n="course-replay-white" size={18} /> Replay</button>
        <button className="cbtn" aria-pressed={tr} onClick={() => setTr(!tr)}><Icon n="course-transcript-white" size={18} /> Transcript</button>
        {d.worked && <button className="cbtn yellow" onClick={onWorked}><Icon n="course-hint-ink" size={18} /> How did Hiroshi do it?</button>}
        <button className={'cbtn turn' + (done ? ' ready' : '')} onClick={onYourTurn}>Your turn <Icon n="course-arrow-right-ink" size={18} /></button>
      </div>
      {done && <div className="callout" role="status">It's your turn! Select <b>Your turn</b> to reply.</div>}
      <Caption text={caption} on={captions} />
    </main>
  )
}

function shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[b[i], b[j]] = [b[j], b[i]] } return b }

function Decision({ dp, meters, onChoose }) {
  const d = DPS[dp]
  const order = useMemo(() => shuffle(['A', 'B', 'C']), [])
  const [hints, setHints] = useState(false)
  const [picked, setPicked] = useState(null)
  return (
    <main className="call-body">
      <Side meters={meters} />
      <div className="strip">
        {ORDER.map((k) => <div key={k} className="stile"><Avatar who={k} size={36} /><span>{PEOPLE[k].short}{k === 'laura' ? ' (you)' : ''}</span></div>)}
      </div>
      <section className="decision" aria-labelledby="prompt">
        <h2 id="prompt">{d.prompt}</h2>
        {hints && <p className="hints"><Icon n="course-hint-ink" size={16} /> {JOB_AID[dp][1]}</p>}
        <div className="choices">
          {order.map((l, i) => (
            <button key={l} data-letter={l} className={'choice' + (picked === l ? ' picked' : '')} onClick={() => { setPicked(l); setTimeout(() => onChoose(l), 250) }}>
              <span className="letter" aria-hidden="true">{'ABC'[i]}</span><span>{d.choices[l]}</span>
            </button>
          ))}
        </div>
        <p className="dfoot"><button className="link small" aria-pressed={hints} onClick={() => setHints(!hints)}>Phrase hints: {hints ? 'on' : 'off'}</button> · Choices are shuffled each time</p>
      </section>
    </main>
  )
}

function Coach({ o, letter, onTry, onNext }) {
  const strong = letter === 'A'
  return (
    <section className="coach" aria-label="Coach feedback">
      <div className="label">COACH</div>
      <h2><span className={'cmark ' + (strong ? 'good' : 'weak')} aria-hidden="true">{strong ? '✓' : '!'}</span>{o.heading}</h2>
      <p>{o.body}</p>
      <div className="plabel">{strong ? 'Phrases to keep' : 'Try this instead'}</div>
      <div className="chips">{o.phrases.map((p) => <span key={p} className="chip">{p}</span>)}</div>
      {strong ? (
        <button className="btn navy full" onClick={onNext}>Continue to the next moment →</button>
      ) : (
        <div className="coach-btns">
          <button className={'btn full ' + (letter === 'C' ? 'yellowbtn' : 'outline')} onClick={onTry}><Icon n="course-replay-ink" size={16} /> Try again{letter === 'C' ? ' (recommended)' : ''}</button>
          <button className={'btn full ' + (letter === 'C' ? 'outline' : 'navy')} onClick={onNext}>Continue</button>
        </div>
      )}
      <p className="coach-note">{strong ? '' : 'Only your first answer counts towards your result.'}</p>
    </section>
  )
}

function Consequence({ dp, letter, meters, before, captions, onTry, onNext }) {
  const o = DPS[dp].out[letter]
  const { speaking, caption, done, stop } = useClips(o.clips, dp + letter)
  return (
    <main className="call-body">
      <Side meters={done ? meters : before} before={done ? before : null} />
      <Tiles speaking={speaking} compact />
      {done ? <Coach o={o} letter={letter} onTry={onTry} onNext={onNext} /> : <button className="skip" onClick={stop}>Skip to feedback</button>}
      <Caption text={caption} on={captions} />
    </main>
  )
}

function ChatMoment({ dp, letter, meters, captions, onNext, flash }) {
  const o = DPS[dp].out[letter]
  const { speaking, caption, done, replayLast } = useClips(o.clips, dp + letter)
  const [tr, setTr] = useState(false)
  return (
    <main className="call-body">
      <Side meters={meters} />
      <Tiles speaking={speaking} />
      {tr && <Transcript lines={o.momentTranscript} onClose={() => setTr(false)} />}
      <div className="actions">
        <button className="cbtn" onClick={() => { replayLast(); flash('Replaying the last line…') }}><Icon n="course-replay-white" size={18} /> Replay</button>
        <button className="cbtn" aria-pressed={tr} onClick={() => setTr(!tr)}><Icon n="course-transcript-white" size={18} /> Transcript</button>
        <button className={'cbtn turn' + (done ? ' ready' : '')} onClick={onNext}>See what happens <Icon n="course-arrow-right-ink" size={18} /></button>
      </div>
      {done && <div className="callout" role="status">{o.momentCallout}</div>}
      <Caption text={caption} on={captions} />
    </main>
  )
}

function ChatScreen({ dp, letter, meters, before, coach, onShowCoach, onTry, onNext }) {
  const o = DPS[dp].out[letter]
  return (
    <main className="call-body">
      <Side meters={coach ? meters : before} before={coach ? before : null} />
      <section className={'chat' + (coach ? ' narrow' : '')} aria-label="Team chat">
        <div className="chat-head"><b>Project Atlas team</b><span>7 members</span></div>
        <div className="chat-body">
          <div className="divider"><span>{o.divider}</span></div>
          {o.messages.map(([meta, who, t], i) => (
            <div key={i} className="msg"><Avatar who={who} size={36} /><div><div className="meta">{meta}</div><div className="bubble">{t}</div></div></div>
          ))}
        </div>
        <div className="chat-input" aria-hidden="true">Write a message…</div>
      </section>
      {coach ? <Coach o={o} letter={letter} onTry={onTry} onNext={onNext} /> : (
        <div className="chat-next"><button className="btn yellowbtn" onClick={onShowCoach} autoFocus>See the coach's feedback <Icon n="course-arrow-right-ink" size={18} /></button></div>
      )}
    </main>
  )
}

/* ---------------- After the call ---------------- */
function MoveChips({ R }) {
  return (
    <div className="movechips">
      {MOVE_SHORT.map((m, i) => (
        <span key={m} className={'mchip ' + (R[i] === 0 ? 'good' : R[i] === 9 ? '' : 'weak')}>
          {R[i] === 0 ? '✓ ' : R[i] === 9 ? '' : '! '}{m}
        </span>
      ))}
    </div>
  )
}

function Outcome({ sum, meters, onMoves, onReplay }) {
  const o = OUTCOMES[sum.outcome]
  const labels = ['Shared understanding', 'Your credibility', 'Project on track']
  return (
    <div className="cream page">
      <div className="eyebrow">{o.eyebrow}</div>
      <h2 className="page-h">{o.heading}</h2>
      <p className="page-p">{o.sub}</p>
      <div className="tom-msg"><Avatar who="tom" size={44} /><div><div className="meta">{o.meta}</div><p>{o.msg}</p></div></div>
      <div className="moves-label">Your five moves</div>
      <MoveChips R={sum.R || []} />
      <p className="refline">{sum.refLine} Next, choose the one move you'll use on your next real call.</p>
      <aside className="yourcall">
        <h3>Your call</h3>
        {labels.map((l, i) => (
          <div key={l} className="meter"><div className="m-top"><span>{l}</span><b>{meters[i]}</b></div><div className="bar"><i style={{ width: meters[i] + '%' }} /></div></div>
        ))}
        <div className="score"><span>Strong decisions: {sum.strong} of 5</span><span className={'badge ' + (sum.outcome === 'clear' ? 'good' : '')}>{o.badge}</span></div>
        <div className="row gap">
          <button className="btn navy" onClick={onMoves}>See your moves</button>
          <button className="btn outline" onClick={onReplay}><Icon n="course-replay-ink" size={16} /> Replay the call</button>
        </div>
      </aside>
    </div>
  )
}

function Debrief({ sum, R, sel, setSel, onReplay, onNext }) {
  return (
    <div className="cream page">
      <div className="eyebrow">AFTER THE CALL</div>
      <h2 className="page-h">Your five moves</h2>
      <table className="moves">
        <caption className="sr-only">Your result at each decision. Only your first answer counts.</caption>
        <tbody>
          {MOVES.map((m, i) => (
            <tr key={m} className={sum.weak === i + 1 ? 'weakest' : ''}>
              <th scope="row">{m}</th>
              <td className="desc">{sum.descs[i]}</td>
              <td><span className={'tag ' + (R[i] === 0 ? 'good' : R[i] === 9 ? 'none' : 'weak')}>{R[i] === 0 ? '✓ ' : R[i] === 9 ? '' : '! '}{sum.tags[i]}</span></td>
              <td>{R[i] === 1 || R[i] === 2 ? <button className="link small" onClick={() => onReplay(i)}><Icon n="course-replay-ink" size={14} /> Replay</button> : null}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="first-note">Only your first answer at each decision counts, even if you tried again.</p>
      <aside className="pick">
        <p className="refl">{sum.refLine}</p>
        <div className={'picknote ' + (sum.weak ? '' : 'allgood')}>{sum.pickNote}</div>
        <fieldset>
          <legend>Which one move will you use on your next real call?</legend>
          {MOVES.map((m, i) => (
            <label key={m} className={'radio' + (sel === i + 1 ? ' on' : '') + (sum.weak === i + 1 ? ' hl' : '')}>
              <input type="radio" name="move" checked={sel === i + 1} onChange={() => setSel(i + 1)} />
              <span className="dot" aria-hidden="true" /><span className="mv">{m}{sum.weak === i + 1 && <span className="needs">Needs most practice</span>}</span>
            </label>
          ))}
        </fieldset>
      </aside>
      <div className="footer">
        <span />
        <button className="btn navy" onClick={onNext} disabled={!sel} aria-describedby={sel ? undefined : 'pickfirst'}>Get my Phrase Sheet <Icon n="course-arrow-right-white" size={18} /></button>
        {!sel && <span id="pickfirst" className="sr-only">Choose a move first</span>}
      </div>
    </div>
  )
}

function JobAid({ sel, flash, onFinish }) {
  const [poll, setPoll] = useState({ rel: '', conf: '', ease: '' })
  const file = SHEETS[(sel || 1) - 1]
  const Group = ({ k, label, opts }) => (
    <fieldset className="poll-q">
      <legend>{label}</legend>
      <div className="opts">{opts.map((o) => (
        <label key={o} className={'opt' + (poll[k] === o ? ' on' : '')}><input type="radio" name={k} checked={poll[k] === o} onChange={() => setPoll({ ...poll, [k]: o })} />{o}</label>
      ))}</div>
    </fieldset>
  )
  return (
    <div className="cream page">
      <div className="eyebrow">TAKE THIS WITH YOU</div>
      <h2 className="page-h">Speaking up on global calls</h2>
      <table className="aid">
        <tbody>
          {JOB_AID.map(([m, p], i) => (
            <tr key={m} className={sel === i + 1 ? 'mine' : ''}><th scope="row">{m}{sel === i + 1 && <span className="yours">Your move</span>}</th><td>{p}</td></tr>
          ))}
        </tbody>
      </table>
      <a className="btn navy dl" href={`/sheets/${file}`} download onClick={() => flash('Phrase sheet downloaded (PDF)')}>
        <Icon n="course-download-white" size={18} /> Download Phrase Sheet (PDF) · {MOVES[(sel || 1) - 1]}
      </a>
      <aside className="poll">
        <h3>Before you go</h3>
        <p>Three quick questions. Your answers are anonymous.</p>
        <Group k="rel" label="How relevant was this to your calls at work?" opts={['Not really', 'A little', 'Quite', 'Very']} />
        <fieldset className="poll-q">
          <legend>How confident do you feel on calls now? (1–10)</legend>
          <div className="scale">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <label key={n} className={'num' + (poll.conf === n ? ' on' : '')}><input type="radio" name="conf" checked={poll.conf === n} onChange={() => setPoll({ ...poll, conf: n })} />{n}</label>
          ))}</div>
          <div className="scale-ends"><span>Not confident</span><span>Very confident</span></div>
        </fieldset>
        <Group k="ease" label="Was it easy to use on your device?" opts={['Yes', 'Mostly', 'No']} />
        <button className="btn navy full" onClick={() => { try { localStorage.setItem('speakeasy-poll', JSON.stringify(poll)) } catch { /* ignore */ } onFinish() }}><Icon n="course-check-white" size={18} /> Submit and finish</button>
      </aside>
    </div>
  )
}

function Retake({ sum, onRetake, onFinish }) {
  return (
    <div className="cream page center">
      <div className="retake">
        <div className="eyebrow">{OUTCOMES[sum.outcome].label} · STRONG DECISIONS: {sum.strong} OF 5</div>
        <h2 className="page-h">Want to try the call again?</h2>
        <p className="page-p">You've seen where the call went off track. Use what you learnt: your meters start fresh at 50, and your first attempt is still saved.</p>
        <div className="row gap">
          <button className="btn navy" onClick={onRetake}><Icon n="course-replay-white" size={16} /> Retake the call</button>
          <button className="btn outline" onClick={onFinish}>Finish now</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Overlays ---------------- */
function Modal({ label, onClose, children, cls = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const prev = document.activeElement
    ref.current?.querySelector('button')?.focus()
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); prev?.focus?.() }
  }, [onClose])
  return (
    <div className="scrim" onClick={onClose}>
      <div className={'modal ' + cls} role="dialog" aria-modal="true" aria-label={label} ref={ref} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  )
}

function HowItWorks({ onClose }) {
  const items = [
    ['course-understanding-ink', 'Three meters', 'Shared understanding, Your credibility and Project on track. Higher is better. They start at 50 and change after each decision.'],
    ['course-hint-ink', 'Phrase hints', 'Turn them on to see useful phrases while you choose.'],
    ['course-replay-ink', 'Replay', 'Hear the last line again. Nobody on the call will notice.'],
    ['course-transcript-ink', 'Captions and transcript', 'Captions are on at the start. Turn them off for extra listening practice. The transcript shows everything said so far.'],
    ['course-replay-ink', 'Try again', 'After a decision you can try again. The meters go back to where they were. Only your first answer counts towards your result.'],
  ]
  return (
    <Modal label="How this works" onClose={onClose}>
      <button className="x corner" onClick={onClose} aria-label="Close"><Icon n="course-close-ink" size={20} /></button>
      <div className="eyebrow">BEFORE YOU START</div>
      <h2 className="m-h">How this works</h2>
      <ul className="howlist">{items.map(([ic, h, p]) => <li key={h}><Icon n={ic} size={20} /><div><b>{h}</b><p>{p}</p></div></li>)}</ul>
      <button className="btn navy" onClick={onClose}>Got it</button>
    </Modal>
  )
}

function Worked({ onClose }) {
  const parts = [['Main point', '"The main point: Tokyo is on track."'], ['Status', '"Supplier testing finished on Friday."'], ['Next step', '"Next step: we start the pilot on Monday."'], ['Risk', '"One risk: shipping costs are up 8%. I\'ll send the figures today."']]
  return (
    <Modal label="How did Hiroshi do it?" onClose={onClose}>
      <div className="eyebrow">WORKED EXAMPLE</div>
      <h2 className="m-h">How did Hiroshi do it?</h2>
      <p>Hiroshi's update has four parts, in this order. Laura's update can follow the same pattern.</p>
      <ol className="worked">{parts.map(([h, q], i) => <li key={h}><b>{i + 1}  {h}</b><span>{q}</span></li>)}</ol>
      <p className="tip"><Icon n="course-hint-ink" size={18} /> Tip: the main point comes first, so listeners know what matters before the details.</p>
      <button className="btn navy" onClick={onClose}>Got it</button>
    </Modal>
  )
}

function LeaveDialog({ onStay, onLeave }) {
  return (
    <Modal label="Leave the call?" onClose={onStay} cls="small">
      <h2 className="m-h">Leave the call?</h2>
      <p>Your progress is saved. You can come back to this point from the start screen.</p>
      <div className="col gap">
        <button className="btn navy full" onClick={onStay}>Stay on the call</button>
        <button className="btn outline full" onClick={onLeave}>Leave and save</button>
      </div>
    </Modal>
  )
}
