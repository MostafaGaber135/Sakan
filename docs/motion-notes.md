# Motion notes

Source: motion.dev docs (react, motion component, animation, transitions, AnimatePresence,
layout animations, scroll animations, SVG, reduce bundle size, MotionConfig, drag).
Installed version: `motion@14.9.0`.

## Package and imports

- Package: `motion` (formerly Framer Motion). Requires React 18.2+.
- Hooks, providers and helpers: `import { … } from 'motion/react'`.
- Lightweight component: `import * as m from 'motion/react-m'` — same API as `motion`, used inside `LazyMotion`.
- App Router: any file that imports Motion is a Client Component (`'use client'`).

## APIs used

| API | One-line example |
| --- | --- |
| `LazyMotion` + `m` | `<LazyMotion features={loadFeatures} strict>` then `<m.div animate={{ opacity: 1 }} />` |
| `domMax` (lazy) | `// features.ts: export default domMax` → `features={() => import('./features').then((r) => r.default)}` |
| `strict` | makes a stray `motion.*` inside `LazyMotion` throw, so only `m.*` is used |
| `MotionConfig` | `<MotionConfig reducedMotion="user">` — transform and layout animations off, opacity kept |
| `initial` / `animate` / `exit` | `<m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />` |
| `initial={false}` | `<m.div initial={false} animate={{ scaleX: share }} />` — no enter animation for content already on screen |
| `transition` (tween) | `transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}` |
| `transition` (spring) | `transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.15 }}` |
| variants | `variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }} initial="hidden" animate="visible"` |
| `stagger` | `transition: { delayChildren: stagger(0.04) }` on the parent variant |
| `whileTap` | `<m.button whileTap={{ scale: 0.97 }} />` |
| `AnimatePresence` | `<AnimatePresence>{show && <m.div key="toast" exit={{ opacity: 0 }} />}</AnimatePresence>` |
| `AnimatePresence mode="popLayout"` | exiting item leaves the flow so siblings reflow with `layout` |
| `AnimatePresence initial={false}` | children present on first render don't animate in |
| `layout` | `<m.li layout />` — animates position/size changes caused by a render |
| `layout="position"` | for text rows whose size changes, avoids scale distortion |
| `layoutId` | `<m.span layoutId="nav-active" />` — shared indicator slides between items |
| `LayoutGroup` | `<LayoutGroup id="sidebar">` — scopes `layoutId`s so two lists don't share one |
| `originX` | `style={{ originX: 0 }}` — transform origin for `scaleX` bars |
| `pathLength` | `<m.path initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} />` |
| `drag="y"` | `<m.div drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(event, info) => …} />` — `info.offset`, `info.velocity` |
| `animate()` | `animate(0, 100, { onUpdate: (latest) => … })` — returns controls with `.stop()` |
| `useInView` | `const isInView = useInView(ref, { once: true })` |
| `useReducedMotion` | `const reduced = useReducedMotion()` — skip the count-up and shake |

## Bundle notes

- `motion` alone ≈ 43 kb; `m` + `LazyMotion` ≈ 5 kb initial.
- `domAnimation` (+24 kb): animations, variants, exit, tap/hover/focus.
- `domMax` (+38 kb): adds drag/pan and layout animations — needed here for `layoutId`, `layout` and drag-to-dismiss, so it is loaded lazily after first render.
