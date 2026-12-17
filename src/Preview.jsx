import { Canvas, HL } from './Canvas.jsx'
const mods = import.meta.glob('./slides/slide*.json', { eager: true })
export default function Preview() {
  const id = new URLSearchParams(location.search).get('s')
  const layer = new URLSearchParams(location.search).get('layer')
  const d = mods[`./slides/${id}.json`]?.default
  if (!d) return <div>no slide</div>
  return <div className="stage" style={{ transform: 'none' }}><Canvas slide={d} layer={layer ? [layer] : null} mod={(e) => (HL.has(e.img) ? { hide: true } : null)} /></div>
}
