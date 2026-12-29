import '@fontsource/anton/latin-400.css';
import '@fontsource-variable/geist/wght.css';
import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { journey, projects, toolbox, type Role } from './content';
import { Human } from './three/human';
import { Stages } from './three/stages';

gsap.registerPlugin(ScrollTrigger);
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!, $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, doc = document.documentElement;

/* ---------- content rendered from data ---------- */
$('#jobs').innerHTML = journey.map(j => `<li><p class="meta">${j.when}</p><h3>${j.company}</h3><p class="meta">${j.role}</p><p class="lead">${j.lead}</p><ul>${j.points.map(p => `<li>${p}</li>`).join('')}</ul></li>`).join('');
$('#ticks').innerHTML = journey.map(() => '<i></i>').join('');
$('#grid').insertAdjacentHTML('beforeend', toolbox.map(([n, w, c, i]) => `<div class="tile" style="--c:${c};--i:${i}"><b>${n}</b><span>${w}</span></div>`).join(''));

/* ---------- dialogs ---------- */
const X = '<button class="d-x" data-close aria-label="Close">&times;</button>', hue: Record<string, [string, string]> = { fulcrum: ['#2743ff', '#fff'], tarash: ['#ff7043', '#15161c'], trip: ['#efe6d2', '#15161c'], saib: ['#b9a5ff', '#15161c'], queue: ['#ffcb2e', '#15161c'] };
function openCase(id: string) {
  const p = projects[id], [c, i] = hue[id], d = $<HTMLDialogElement>('#case');
  d.innerHTML = `${X}<div class="d-top" style="--c:${c};--i:${i}"><p>${p.tag}</p><h2>${p.name}</h2><p>${p.line}</p></div>
  <div class="d-res">${p.results.map(([b, s]) => `<div><b>${b}</b>${s}</div>`).join('')}</div>
  <div class="d-body"><div><h3>The problem</h3><p>${p.problem}</p></div><div><h3>What I did</h3><p>${p.mine}</p></div>
  <div class="wide"><h3>How it works</h3><ol class="flow">${p.architecture.map(a => `<li>${a}</li>`).join('')}</ol></div>
  <div class="hard"><h3>Hard parts</h3><dl>${p.hard.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div><div><h3>Built with</h3><p>${p.tech}</p></div></div>`; show(d);
}
$('#resume').innerHTML = `${X}<div class="d-top"><h2>Akshay Hooda</h2><p>Backend & Generative AI Engineer. Gurugram, India. 4+ years building Java and Spring Boot systems, now focused on production AI.</p><div class="row">${import.meta.env.VITE_NO_PDF ? '' : '<a class="btn white" href="./Akshay_Hooda_Resume.pdf" download>Download PDF</a>'}<a class="btn line" href="mailto:akshayhooda777@gmail.com">akshayhooda777@gmail.com</a></div></div>
<div class="r-body"><div class="r-job"><div><strong>Own product</strong></div><div><h3>Tarash</h3><p><strong>Solo builder, in development</strong></p><ul><li>${projects.tarash.line}</li><li>Script engine, voice, 3D scenes in code, camera direction, packaging and a per-page queue.</li></ul><small>${projects.tarash.tech}</small></div></div>${[...journey].reverse().map(j => `<div class="r-job"><div><strong>${j.when}</strong></div><div><h3>${j.company}</h3><p><strong>${j.role}</strong></p><ul>${[j.lead, ...j.points].map(x => `<li>${x}</li>`).join('')}</ul><small>${j.stack}</small></div></div>`).join('')}
<div class="r-job"><div><strong>Jul 2018 – May 2022</strong></div><div><h3>Chandigarh University</h3><p>B.Tech in Computer Science, AI & ML specialization</p></div></div></div>`;
let lenis: Lenis | null = null;
function show(d: HTMLDialogElement) { d.showModal(); d.scrollTop = 0; d.dataset.lenisPrevent = ''; lenis?.stop(); closeMenu(); }
$$<HTMLDialogElement>('dialog').forEach(d => { d.addEventListener('close', () => lenis?.start()); d.addEventListener('click', e => { if (e.target === d || (e.target as HTMLElement).closest('[data-close]')) d.close(); }); });

/* ---------- nav ---------- */
const nav = $('#nav'), burger = $('#burger'); function closeMenu() { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
burger.onclick = () => burger.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
document.addEventListener('click', e => {
  const t = e.target as HTMLElement, a = t.closest<HTMLAnchorElement>('a[href^="#"]'), pr = t.closest<HTMLElement>('[data-project]'); if (!nav.contains(t)) closeMenu();
  if (pr) openCase(pr.dataset.project!); if (t.closest('[data-resume]')) show($('#resume'));
  if (a) { const el = $(a.getAttribute('href')!); if (!el) return; e.preventDefault(); closeMenu(); const y = el.id === 'journey' ? el.offsetTop + innerHeight * .15 : el.dataset.stage ? el.offsetTop + innerHeight * .06 : el.id === 'contact' ? doc.scrollHeight : el.offsetTop; if (lenis) lenis.scrollTo(y, { duration: 1.8, lock: true }); else scrollTo(0, y); }
});
document.addEventListener('keydown', e => e.key === 'Escape' && closeMenu());

/* ---------- smooth scroll ---------- */
if (!reduced) { lenis = new Lenis({ lerp: .11, anchors: false }); lenis.on('scroll', ScrollTrigger.update); }

/* ---------- choreography ---------- */
const jEl = $('#journey'), jobs = $$('#jobs>li'), ticks = $$('#ticks i'), year = $('.year b'); let chap = -1;
const cIn = gsap.utils.interpolate, yearTo = (y: string) => { year.textContent = y; if (!reduced) gsap.fromTo(year, { xPercent: 26, rotateY: -50 }, { xPercent: 0, rotateY: 0, duration: 1.1, ease: 'expo.out' }); };
function chapter(i: number, raw: number) {
  ticks.forEach((t, k) => t.style.setProperty('--f', String(gsap.utils.clamp(0, 1, raw - k)))); if (i === chap) return; chap = i;
  jobs.forEach((l, k) => { l.classList.toggle('on', k === i); l.classList.toggle('past', k < i); }); yearTo(journey[i].year);
  gsap.to(jEl, { '--jb': journey[i].color, '--ji': journey[i].ink, duration: reduced ? 0 : .8, ease: 'power2.out' }); void cIn;
}
const steps: Record<string, { li: HTMLElement[]; bar: HTMLElement; on: number }> = {}; $$('[data-stage]').forEach(s => steps[s.dataset.stage!] = { li: $$('.steps li', s), bar: $('.bar i', s), on: -1 });
function step(id: string, i: number, p: number) { const s = steps[id]; s.bar.style.transform = `scaleX(${p})`; if (s.on === i) return; s.on = i; s.bar.closest('.stage')!.classList.toggle('going', i > 0); s.li.forEach((l, k) => { l.classList.toggle('on', k === i); l.classList.toggle('past', k < i); }); }
step('fulcrum', 0, 0); step('tarash', 0, 0); chapter(0, 0);

// how-I-work: words ink in as you read
const cr = $('.creed p'); cr.innerHTML = cr.textContent!.split(' ').map(w => `<i>${w}</i>`).join(' ');
if (!reduced) {
  gsap.from('.h-a .ln,.h-b .ln', { yPercent: 60, opacity: 0, rotateX: -70, transformOrigin: '50% 100%', duration: 1.2, stagger: .1, ease: 'expo.out', delay: .15 });
  gsap.to('.h-a', { yPercent: -70, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } });
  $$('.split .txt,.work-head').forEach(t => gsap.from(t.children, { y: 70, opacity: 0, duration: .9, stagger: .07, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 66%' } }));
  $$('.stage').forEach(s => gsap.fromTo($('.pin', s), { '--ci': '4vw', '--cr': '40px' }, { '--ci': '0vw', '--cr': '0px', ease: 'none', scrollTrigger: { trigger: s, start: 'top 90%', end: 'top top', scrub: true } }));
  const cards = $$('.card'); cards.forEach((c, i) => { c.style.setProperty('--k', String(i)); if (i < cards.length - 1) gsap.to(c, { scale: .9 + i * .02, rotateX: -5, ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 14%', scrub: true, onLeave: () => c.dataset.covered = '1', onEnterBack: () => delete c.dataset.covered } }); });
  $$('.nums dd').forEach(d => { const o = { v: 0 }, n = +d.dataset.n!; gsap.to(o, { v: n, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: d, start: 'top 85%' }, onUpdate: () => d.textContent = Math.round(o.v).toLocaleString('en-IN') + d.dataset.s, onStart: () => d.textContent = '0' }); });
  // toolbox: tiles fly in from depth and lock into the grid
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#toolbox', start: 'top 35%', end: 'bottom bottom', scrub: .4 } });
  $$('.tile').forEach((t, i) => { const a = i * 2.4; tl.fromTo(t, { x: Math.cos(a) * innerWidth * .35, y: Math.sin(a) * innerHeight * .5, z: -1500 - (i % 4) * 260, rotateY: i % 2 ? 130 : -130, rotateX: (i % 3 - 1) * 60, opacity: 0 }, { x: 0, y: 0, z: 0, rotateY: 0, rotateX: 0, duration: 1, ease: 'power3.out' }, (i % 5) * .13 + Math.floor(i / 5) * .08).to(t, { opacity: 1, duration: .25, ease: 'none' }, '<'); }); tl.to({}, { duration: .35 });
  tl.fromTo('.grid h2', { scale: 1.25 }, { scale: 1, duration: 1.2, ease: 'power2.out' }, 0);
  gsap.fromTo('.creed i', { '--o': 0 }, { '--o': 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '.creed p', start: 'top 78%', end: 'bottom 55%', scrub: true } });
}

/* ---------- 3D ---------- */
let human: Human | null = null, stages: Stages | null = null; const status = $('#status'), label = status.textContent!;
const roleBtns = $$('[data-role]'); roleBtns.forEach(b => b.onclick = () => { roleBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); (stages?.scene('fulcrum') as any)?.setRole(b.dataset.role as Role); });
$('#load').oninput = e => { const v = +(e.target as HTMLInputElement).value; $('#loadv').textContent = v + 'K' + (v === 12 ? '+' : '') + ' requests/min'; if (stages) stages.load = v / 12; };
$('#wave').onclick = () => human?.wave();

async function boot() {
  try {
    await Promise.all(["60px Anton", "600 40px 'Geist Variable'"].map(f => document.fonts.load(f, 'Akshay')));
    human = new Human($<HTMLCanvasElement>('#human') as any, reduced); human.onChapter = chapter; status.textContent = 'Loading 0%';
    await human.load(p => status.textContent = p < 1 ? `Loading ${Math.round(p * 100)}%` : label);
    doc.classList.add('gl'); stages = new Stages(); stages.onStep = step; setTimeout(() => human?.wave(), 900); setTimeout(() => stages!.warm(), 1600);
  } catch (e) { console.error('3D unavailable, showing the still version', e); status.textContent = label; human = null; doc.classList.add('no-gl');
    $$('.split [data-slot]').forEach(x => x.append($('.ph').cloneNode(true))); ScrollTrigger.refresh(); }
  ScrollTrigger.refresh();
}
let last = performance.now(), slow = 0, seen = 0;
function loop(now: number) {
  const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; lenis?.raf(now); const t = now / 1000;
  human?.frame(t, dt); stages?.frame(t, dt); if (!human) { const r = jEl.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { const x = gsap.utils.clamp(0, 4.99, -r.top / (r.height - innerHeight) * 5); chapter(Math.floor(x), x); } $$('[data-stage]').forEach(s => { const q = s.getBoundingClientRect(), p = gsap.utils.clamp(0, .999, -q.top / (q.height - innerHeight)); step(s.dataset.stage!, Math.floor(p * steps[s.dataset.stage!].li.length), p); }); }
  // adaptive quality: step resolution down if frames run long
  if (stages && raw < .3) { seen++; slow += +(raw > 1 / 38); if (seen > 90) { if (slow > 45 && human!.q > .55) { human!.q *= .82; stages.q *= .82; human!.resize(); } seen = slow = 0; } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop); addEventListener('resize', () => { human?.resize(); ScrollTrigger.refresh(); }); boot();
if (import.meta.env.DEV) (window as any).__s = { lenis, get human() { return human; }, get stages() { return stages; } };
