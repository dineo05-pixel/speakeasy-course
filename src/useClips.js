import { useEffect, useRef, useState, useCallback } from 'react'
import { parseVtt } from './logic.js'

const cueCache = {}
async function loadCues(file) {
  if (cueCache[file]) return cueCache[file]
  try {
    const r = await fetch(`/captions/${file}.vtt`)
    cueCache[file] = r.ok ? parseVtt(await r.text()) : []
  } catch { cueCache[file] = [] }
  return cueCache[file]
}

// Plays a list of {file, who} clips in order. Returns who is speaking, the live caption and whether it has finished.
export function useClips(clips, runKey) {
  const audio = useRef(null)
  const [idx, setIdx] = useState(-1)
  const [caption, setCaption] = useState('')
  const [done, setDone] = useState(false)
  const token = useRef(0)

  const playFrom = useCallback(async (start, only = false) => {
    const my = ++token.current
    if (!audio.current) audio.current = new Audio()
    const a = audio.current
    setDone(false)
    for (let i = start; i < clips.length; i++) {
      if (my !== token.current) return
      const c = clips[i]
      const cues = await loadCues(c.file)
      setIdx(i)
      setCaption('')
      await new Promise((resolve) => {
        a.src = `/audio/${c.file}.mp3`
        a.ontimeupdate = () => {
          const t = a.currentTime
          const cue = cues.find((q) => t >= q.start && t <= q.end + 0.25)
          setCaption(cue ? cue.text : '')
        }
        a.onended = resolve
        a.onerror = resolve
        a.play().catch(() => setTimeout(resolve, 400))
      })
      if (only) break
    }
    if (my !== token.current) return
    a.ontimeupdate = null
    setIdx(-1)
    setCaption('')
    setDone(true)
  }, [clips])

  useEffect(() => {
    if (!clips || clips.length === 0) { setDone(true); return }
    playFrom(0)
    return () => {
      token.current++
      if (audio.current) { audio.current.pause(); audio.current.ontimeupdate = null; audio.current.onended = null }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey])

  const replayLast = useCallback(() => {
    if (!clips.length) return
    const last = idx >= 0 ? idx : clips.length - 1
    playFrom(last, true)
  }, [clips, idx, playFrom])

  const stop = useCallback(() => {
    token.current++
    if (audio.current) { audio.current.ontimeupdate = null; audio.current.onended = null; audio.current.pause() }
    setIdx(-1); setCaption(''); setDone(true)
  }, [])

  return { speaking: idx >= 0 ? clips[idx].who : null, caption, done, replayLast, stop }
}

export function useIntro() {
  const a = useRef(null)
  const [playing, setPlaying] = useState(null)
  const play = (key, file) => {
    if (a.current) a.current.pause()
    const el = new Audio(`/audio/${file}.mp3`)
    el.preload = 'auto'
    el.onended = () => setPlaying(null)
    a.current = el
    el.play().catch(() => setPlaying(null))
    setPlaying(key)
  }
  useEffect(() => () => a.current && a.current.pause(), [])
  return { playing, play }
}
