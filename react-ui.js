/* React UI layer (no build step). React only owns the small UI: nav, mobile menu, scroll bar, dock.
   All per-frame animation (pond, particles, scroll) stays in script.js, so React never causes lag. */
import React, { useEffect, useRef, useState } from 'https://esm.sh/react@18.3.1'
import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client'
import htm from 'https://esm.sh/htm@3.1.1'

const html = htm.bind(React.createElement)
const LINKS = [['about', 'About'], ['journey', 'Journey'], ['blueprint', 'Blueprint'], ['play', 'Play'], ['contact', 'Contact']]

function useEntered() {                                   // show UI after the portal opens
  const [v, setV] = useState(!!document.querySelector('.portal.gone'))
  useEffect(() => { const f = () => setV(true); addEventListener('sg:entered', f); return () => removeEventListener('sg:entered', f) }, [])
  return v
}
function useActive() {                                    // highlight the section in view
  const [a, setA] = useState('')
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setA(e.target.id)), { rootMargin: '-45% 0px -50% 0px' })
    LINKS.forEach(([id]) => { const el = document.getElementById(id); el && io.observe(el) })
    return () => io.disconnect()
  }, [])
  return a
}

function App() {
  const on = useEntered(), active = useActive()
  const [menu, setMenu] = useState(false), [snd, setSnd] = useState(true), [lite, setLite] = useState(false)
  const bar = useRef(null)

  useEffect(() => { const f = e => setSnd(e.detail); addEventListener('sg:sound', f); return () => removeEventListener('sg:sound', f) }, [])
  useEffect(() => {                                       // progress bar: direct DOM write, zero re-renders
    let tk = 0
    const u = () => { tk = 0; const m = document.documentElement.scrollHeight - innerHeight; if (bar.current) bar.current.style.transform = 'scaleX(' + (m > 0 ? Math.min(1, scrollY / m) : 0).toFixed(4) + ')' }
    const f = () => { if (!tk) tk = requestAnimationFrame(u) }
    addEventListener('scroll', f, { passive: true }); u()
    return () => removeEventListener('scroll', f)
  }, [])

  const nav = id => e => { e.preventDefault(); setMenu(false); window.SG && window.SG.go('#' + id) }
  const pill = on => 'cursor-pointer rounded-full border border-acc/20 bg-ink/70 px-3.5 py-2 text-xs transition-colors hover:text-mist ' + (on ? 'text-acc' : 'text-mute')
  if (!on) return null

  return html`<${React.Fragment}>
    <i ref=${bar} class="fixed left-0 top-0 z-[95] h-px w-full origin-left scale-x-0 bg-acc"></i>
    <header class="fixed inset-x-0 top-0 z-[90] flex items-center justify-between px-4 py-4 md:px-12">
      <a href="#top" onClick=${nav('top')} class="font-serif text-2xl italic">Sabuj Ghorai</a>
      <nav class="hidden gap-6 rounded-full border border-acc/20 bg-ink/60 px-6 py-2.5 md:flex">
        ${LINKS.map(([id, t]) => html`<a key=${id} href=${'#' + id} onClick=${nav(id)} class=${'text-sm transition-colors hover:text-mist ' + (active === id ? 'text-acc' : 'text-mute')}>${t}</a>`)}
      </nav>
      <button aria-label="Menu" aria-expanded=${menu} onClick=${() => setMenu(!menu)} class="cursor-pointer p-2 text-xl text-mist md:hidden">${menu ? '✕' : '☰'}</button>
    </header>
    ${menu && html`<div class="fade-in fixed inset-0 z-[85] flex flex-col items-center justify-center gap-7 bg-ink/95 md:hidden">
      ${LINKS.map(([id, t]) => html`<a key=${id} href=${'#' + id} onClick=${nav(id)} class="font-serif text-4xl italic text-mist">${t}</a>`)}
    </div>`}
    <div class="fixed bottom-4 right-4 z-[95] flex gap-2" style=${{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <button class=${pill(snd)} onClick=${() => window.SG && window.SG.toggleSound()}>${snd ? '♪ on' : '♪ off'}</button>
      <button class=${pill(lite)} title="Fewer effects for slow phones" onClick=${() => { const v = !lite; setLite(v); window.SG && window.SG.setLite(v) }}>${lite ? 'Lite on' : 'Lite off'}</button>
    </div>
  <//>`
}

createRoot(document.getElementById('ui-root')).render(html`<${App} />`)