---
name: motion-design
description: Craft for UI animation and micro-interactions — easing, timing, springs, gesture/drag physics, enter-exit transitions, interruptibility, and reduced-motion. Use when building or polishing how an interface moves and responds to input: transitions, dropdowns, drawers, toasts, hovers, list reordering, page-load sequences, drag gestures. Complements the `frontend-design` skill, which owns layout, palette, and typography.
---

# Motion Design

Motion is a language for communicating change, not decoration. Every animation should answer one of: *where did this come from*, *what just changed*, *is the system responding to me*, *how are these two things related*. If an animation doesn't answer one of those, cut it. Distilled from Emil Kowalski's *Animations on the Web* and the interaction patterns behind Sonner and Vaul.

## When to use this skill

Reach for it when the task is about *feel*: adding or fixing transitions, a dropdown/popover/menu, a bottom sheet or drawer, toasts, hover and press states, animated list insertion/reordering, an orchestrated page-load reveal, scroll-triggered reveals, or any drag/swipe gesture. It assumes layout, color, and type are already decided (that's `frontend-design`'s job) — this is the polish pass.

Do **not** over-apply it. A page can be excellent with almost no animation. Extra motion is one of the strongest tells that a UI was generated rather than designed.

## Animate only cheap properties

Animate `transform` and `opacity`. Both are handled by the compositor and hold 60fps (120 on capable displays) without touching layout.

Never animate `width`, `height`, `top`/`left`/`right`/`bottom`, `margin`, `padding`, or `border-width` in a transition — each one forces layout on every frame and stutters. Get the same visual result with `transform: translate()` / `scale()`. For size changes that genuinely need layout (an expanding container, a reordering list), use a FLIP technique or the View Transitions API, not a raw `height` transition.

`filter: blur()` and `backdrop-filter` are expensive — use them for a single element and a short duration, never across a list or a full-screen overlay that stays up.

Add `will-change: transform` immediately before an animation starts and remove it when the animation ends. Leaving it on, or setting it on many elements, promotes too many layers and makes things slower.

## Easing

The browser defaults (`ease`, `linear`, `ease-in-out` as the CSS keyword) are the wrong choice most of the time. Pick easing by what the motion is doing:

- **Enter / appear / respond to a click** → **ease-out**: fast at the start, settling at the end. It feels responsive because the element reacts instantly to the user, then decelerates like a real object. Use `cubic-bezier(0.16, 1, 0.3, 1)` (a strong, confident ease-out) or `cubic-bezier(0.33, 1, 0.68, 1)` for something gentler.
- **Exit / dismiss** → **ease-in** (`cubic-bezier(0.4, 0, 1, 1)`): starts slow, accelerates away. The user already decided; get it off screen.
- **Move across the screen** (a thing traveling from A to B) → **ease-in-out** (`cubic-bezier(0.65, 0, 0.35, 1)`): accelerate, cruise, decelerate.
- **Hover / press feedback** → a quick ease-out, near-linear is fine because the distance is tiny.

Never use `ease-in` for something entering — it hangs motionless for a beat and feels broken. Never use `linear` for movement (only for continuous things like spinners or progress).

## Duration

Functional UI motion lives in a narrow band:

| Motion | Duration |
|---|---|
| Hover / press / color change | 100–150ms |
| Small element enter/exit (tooltip, menu item, checkbox) | 150–200ms |
| Medium (dropdown, popover, toast) | 200–300ms |
| Large (dialog, drawer, sheet, full-screen) | 300–400ms |
| Page-load orchestration | up to ~500ms total, staggered |

Bigger elements and longer distances get more time; small things should be near-instant. Almost nothing functional should exceed 500ms — past that it stops feeling like feedback and starts feeling like waiting. **Exits are faster than enters** (roughly 0.7–0.8×): the decision is already made.

## Springs

Use a spring instead of a duration-based easing whenever the animation is **interruptible** or **driven by a gesture** — drawers, drag-to-dismiss, anything the user can grab mid-flight, toasts that stack and reflow. Springs are defined by physics (stiffness, damping, mass), not a fixed time, so when the target changes mid-animation they retarget smoothly from the current position and velocity instead of restarting.

With Motion (Framer Motion) / Motion One:

- General UI: `{ type: "spring", stiffness: 400, damping: 30 }`
- Snappy, minimal overshoot (buttons, small toggles): `stiffness: 500, damping: 40`
- Soft, natural (sheets, large surfaces): `stiffness: 260, damping: 26`

Keep overshoot subtle. A tiny bounce reads as physical; a visible wobble reads as a toy. Reserve real bounce for playful, non-critical moments.

## Interruptibility and origin

**Never queue animations.** If the user re-triggers an element that's still animating (double-clicks a menu, flicks a drawer back), animate from the *current* position, don't wait for the first animation to finish or snap to the end. Spring-based and `transition`-on-state systems do this for free; hand-rolled `setTimeout` chains do not.

**Animate from where things come from.** A dropdown should scale and fade in from a `transform-origin` near its trigger, not appear dead-center. A drawer slides from its edge. A toast enters from the side it lives on. Combine a small `scale(0.96 → 1)` with `opacity(0 → 1)` and a few pixels of `translateY` for menus and popovers — never scale from 0, and never slide a long distance for a small element.

## Enter vs exit

They're not mirror images. The enter can be expressive (it introduces something new). The exit should be quick and often simpler — sometimes just an opacity fade with a slight `translate`, or nothing at all if the fastest dismissal is what the user wants. If an exit animation makes "close" feel sluggish, shorten or drop it.

## Lists

- **Insertion/removal**: fade + a short `translateY` (8–12px). Animate siblings into their new positions with a layout animation (`layout` prop / FLIP), don't let them jump.
- **Stagger**: 20–40ms between items, and cap the total (e.g. stop staggering after ~8 items or ~250ms) so long lists don't crawl.
- **Reordering**: FLIP or View Transitions; never animate `top`/`margin`.

## Gestures and drag

- Follow the pointer 1:1 while dragging.
- **Rubber-band** past bounds: apply resistance (e.g. move by `delta * 0.2` beyond the edge) so the surface feels attached but bounded.
- On release, **project** the resting point from velocity (not just current position) and animate there with a spring — a fast flick should dismiss even if the finger didn't travel far.
- Provide **snap points** (closed / half / open) and snap to the nearest by projected position.

## Accessibility floor (non-negotiable)

- Honor `prefers-reduced-motion: reduce` — replace movement with an instant change or a plain opacity fade; kill parallax, autoplaying loops, and large translations. Wrap it once, apply everywhere.
- Content that animates in must be in the DOM and exposed to assistive tech immediately — don't gate meaning behind an animation.
- Don't move focus around during a transition; set focus at the end.
- No infinite attention-grabbing motion next to text.

## Quick self-check before shipping

1. Does each animation communicate something, or is it decoration? Cut the decoration.
2. Any `width`/`height`/`top`/`left`/`margin` in a transition? Replace with `transform`.
3. Enter = ease-out, exit = ease-in-and-faster?
4. Everything interruptible? Try double-triggering it.
5. Do popovers/menus/drawers emerge from their origin?
6. `prefers-reduced-motion` path tested?
7. Throttle the CPU 4× in devtools — still smooth?
