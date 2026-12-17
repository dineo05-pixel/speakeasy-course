import { useLayoutEffect, useRef, useState } from 'react'
// Renders a Storyline slide (converted to JSON) at its exact 1280x720 positions.
const FONT = { 'Google Sans': "'Google Sans','Google Sans Flex',Lato,sans-serif", 'Google Sans Flex': "'Google Sans Flex','Google Sans',Lato,sans-serif", Lato: 'Lato,sans-serif', '+major': 'Lato,sans-serif', '+minor': 'Lato,sans-serif', Calibri: 'Lato,sans-serif' }
export const HL = new Set(['/sl/R6i2oac6cqvr.png', '/sl/R6fXXpXwwPYm.png'])

export const txt = (e) => (e.text || []).map((b) => b.s.map((s) => s.t).join('')).join('\n')
export const center = (e) => [e.x + e.w / 2, e.y + e.h / 2]
export const inside = (p, e) => p[0] >= e.x - 0.5 && p[0] <= e.x + e.w + 0.5 && p[1] >= e.y - 0.5 && p[1] <= e.y + e.h + 0.5

// Find a button's bounds: the smallest shape that contains the text element whose text matches.
export function btn(els, label, opts = {}) {
  const t = els.find((e) => e.text && (typeof label === 'string' ? txt(e).trim() === label : label.test(txt(e))))
  if (!t) return null
  const c = center(t)
  const boxes = els.filter((e) => e !== t && (e.k === 'roundRect' || e.k === 'rect' || e.k === 'clkAreaRect' || e.k === 'oval') && inside(c, e) && e.w * e.h < (opts.max || 200000))
  boxes.sort((a, b) => a.w * a.h - b.w * b.h)
  return boxes[0] || t
}
export const byName = (els, n) => els.find((e) => e.n === n)

function Text({ e, sub }) {
  // Shrink (never grow) text that overflows its Storyline box, since browser font metrics differ slightly
  const ref = useRef(null)
  const [k, setK] = useState(1)
  const key = JSON.stringify(e.text) + (sub ? sub('%RefLine%%PickNote%%D1%') : '')
  useLayoutEffect(() => { setK(1) }, [key])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || e.nowrap || single) return
    const kids = [...el.children]
    const content = kids.reduce((a, c) => a + c.offsetHeight, 0)
    const avail = el.clientHeight - parseFloat(getComputedStyle(el).paddingTop) - parseFloat(getComputedStyle(el).paddingBottom)
    if (content > avail + 3 && k > 0.8) setK((v) => Math.max(0.8, v - 0.04))
  })
  const dc = e.k === 'textBox' || e.k === 'checkBox' || e.k === 'radioButton' ? '#000' : '#FFFFFF'
  const pad = e.pad || [10, 5, 10, 5]
  const fsMax = Math.max(...e.text.flatMap((b) => b.s.map((x) => x.fs || 18)))
  const single = e.text.length === 1 && !e.text[0].s.some((x) => x.t.includes('\n') || x.t.includes('%')) && e.h < fsMax * 1.2 * 2 - 2
  const jc = e.va === 'm' ? 'center' : e.va === 'b' ? 'flex-end' : 'flex-start'
  return (
    <div className="sl-text" ref={ref} style={{ padding: `${pad[1]}px ${pad[2]}px ${pad[3]}px ${pad[0]}px`, justifyContent: jc, whiteSpace: (e.nowrap || single) && !e.callout ? 'pre' : 'pre-wrap' }}>
      {e.text.map((b, i) => {
        const fs0 = (b.s[0]?.fs || 18) * k
        const lh = b.lh ? b.lh * k + 'px' : (b.lhm || 1) * 1.2
        return (
          <div key={i} style={{ textAlign: b.align || 'left', lineHeight: lh, marginBottom: b.sa || 0, marginTop: b.sb || 0, paddingLeft: b.indent || 0, minHeight: b.lh ? b.lh * k : fs0 * 1.2 * (b.lhm || 1) }}>
            {b.s.map((s, j) => {
              let t = s.t.replace(/\n$/, '')
              if (sub) t = sub(t)
              return <span key={j} style={{ fontSize: s.fs * k, fontWeight: s.b ? 700 : 400, fontStyle: s.i ? 'italic' : 'normal', textDecoration: s.u ? 'underline' : 'none', color: s.c || dc, fontFamily: FONT[s.ff] || FONT.Lato, letterSpacing: s.ls ? s.ls / 10 + 'px' : 0 }}>{t}</span>
            })}
          </div>
        )
      })}
    </div>
  )
}

function Callout({ e }) {
  const r = Math.min(e.w, e.h) * 0.1667
  const tx = e.w / 2 + e.callout[0] * e.w, ty = e.h / 2 + e.callout[1] * e.h
  // tail base on the nearest edge
  const below = ty > e.h, above = ty < 0
  const bx = Math.min(Math.max(tx, r + 14), e.w - r - 34)
  const tail = below ? `M${bx} ${e.h - 1} L${tx} ${ty} L${bx + 20} ${e.h - 1}Z` : above ? `M${bx} 1 L${tx} ${ty} L${bx + 20} 1Z` : ''
  return (
    <svg className="sl-svg" width={e.w} height={e.h} style={{ overflow: 'visible' }} aria-hidden="true">
      <rect x="0" y="0" width={e.w} height={e.h} rx={r} fill={e.fill || 'none'} stroke={e.line || 'none'} />
      {tail && <path d={tail} fill={e.fill || 'none'} />}
    </svg>
  )
}

export function El({ e, st, sub, style }) {
  if (!st && e.states && e.states.Normal) st = 'Normal'
  const s = st && e.states && e.states[st] ? { ...e, ...Object.fromEntries(Object.entries(e.states[st]).filter(([, v]) => v !== null && v !== undefined)) } : e
  const box = { left: s.x, top: s.y, width: s.w, height: s.h, transform: s.rot ? `rotate(${s.rot}deg)` : undefined, ...style }
  if (s.k === 'clkAreaRect') return null
  if (s.k === 'importedVector') {
    return (
      <svg className="sl-abs" style={{ ...box, overflow: 'visible' }} viewBox={(s.vb || [s.x, s.y, s.w, s.h]).join(' ')} preserveAspectRatio="none" aria-hidden="true">
        <path d={s.path} fill={s.fill || 'none'} stroke={s.line || 'none'} strokeWidth={s.line ? s.lw || 1 : 0} vectorEffect="non-scaling-stroke" fillRule="evenodd" />
      </svg>
    )
  }
  if (s.callout) return <div className="sl-abs" style={box}><Callout e={s} />{s.text && <Text e={s} sub={sub} />}</div>
  const rad = s.oval ? '50%' : s.rad ? Math.min(s.w, s.h) * s.rad : s.radc ? Math.min(Math.min(s.w, s.h) * 0.1667, 14) : 0
  const isPic = s.k === 'pic' || s.k === 'svgimage'
  const deco = {
    background: !isPic && s.img ? `url(${s.img}) center/cover no-repeat` : s.fill || 'transparent',
    border: s.line && s.lw !== 0 ? `${Math.max(s.lw || 1, 1)}px ${s.dash ? 'dashed' : 'solid'} ${s.line}` : 'none',
    borderRadius: rad,
  }
  if (s.k === 'checkBox' || s.k === 'radioButton') {
    const on = st === 'Selected'
    const tm = (s.tm || [10, 5, 10, 5]).map((v, i) => (v < 0 ? [10, 5, 10, 5][i] : v))
    return (
      <div className="sl-abs sl-check" style={{ ...box, ...deco, borderRadius: Math.min(s.w, s.h) * 0.16 }}>
        <span className={'sl-glyph ' + (s.k === 'radioButton' ? 'radio' : 'box') + (on ? ' on' : '')} style={{ left: tm[0] + 6 }} aria-hidden="true" />
        {s.text && <Text e={{ ...s, va: 'm', pad: [tm[0] + 36, tm[1], tm[2], tm[3]] }} sub={sub} />}
      </div>
    )
  }
  return (
    <div className="sl-abs" style={{ ...box, ...deco }}>
      {isPic && s.img && <img src={s.img} alt="" draggable="false" style={{ width: '100%', height: '100%', display: 'block', borderRadius: rad }} />}
      {s.text && <Text e={s} sub={sub} />}
    </div>
  )
}

// slide: converted JSON. mod(e,i) may return {hide, st, style, text}. sub(t) replaces %Var% text.
export function Canvas({ slide, mod, sub, layer, layerMod, children, bg = true }) {
  const draw = (els, m) => els.map((e, i) => {
    const o = (m && m(e, i)) || {}
    if (e.y + e.h < 0) return null
    if (o.hide) return null
    const ee = o.text !== undefined ? { ...e, text: o.text } : o.patch ? { ...e, ...o.patch } : e
    return <El key={i} e={ee} st={o.st} sub={sub} style={o.style} />
  })
  return (
    <div className="sl" style={{ background: bg ? slide.bg?.fill || '#F3ECE1' : 'transparent' }}>
      {draw(slide.el, mod)}
      {layer && slide.layers.filter((l) => layer.includes(l.name)).map((l) => <div key={l.name} className="sl-layer">{draw(l.el, layerMod)}</div>)}
      {children}
    </div>
  )
}

// Transparent, keyboard-focusable hit area over a drawn button.
export function Hit({ r, label, onClick, pressed, disabled, className = '', round }) {
  if (!r) return null
  return (
    <button className={'hit ' + className} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}
      style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: round ? '50%' : Math.min(r.w, r.h) * (r.rad || 0.12) }} />
  )
}
