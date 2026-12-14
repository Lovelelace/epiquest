# 07 — Accessibility

The reference is **WCAG 2.2 level AA** (RGAA in France), on the web and on mobile. Accessibility is built with every screen: it is not added at the end.

## Web — structure

- **A11Y-01** — Use semantic HTML before ARIA: `<button>` for an action, `<a>` for navigation, `<nav>`, `<main>`, `<header>`, real lists and tables.
- **A11Y-02** — Each page has a unique `<title>`, a single `<h1>` and hierarchical headings without skipping levels.
- **A11Y-03** — Each form field has an associated visible label (`<label for>`). Input errors are linked to the field (`aria-describedby`) and announced.
- **A11Y-04** — Every meaningful image has alternative text. A decorative image has `alt=""`.

## Web — keyboard

- **A11Y-05** — Every feature is usable **with the keyboard alone**, including what is done with the mouse (drag and drop, drawing, moving on a map). There is always a keyboard alternative.
- **A11Y-06** — Tab order follows the visual and logical order. No positive `tabindex`.
- **A11Y-07** — Focus is **always visible**. You MUST NEVER write `outline: none` without a replacement style.
- **A11Y-08** — A modal traps focus while it is open, closes with `Escape` and returns focus to the element that opened it.
- **A11Y-09** — Keyboard shortcuts are documented and do not block screen reader shortcuts.

## Web — dynamic and visual content

- **A11Y-10** — Content that changes without user action (game event, roll result, next turn) is announced through an `aria-live` region.
- **A11Y-11** — All content drawn in canvas or SVG has an **equivalent, navigable text alternative**.
- **A11Y-12** — Contrast of at least **4.5:1** for body text and 3:1 for large text and interface components.
- **A11Y-13** — Information is **never conveyed by color alone**: add an icon, a pattern or text (low HP, conditions, allies and enemies).
- **A11Y-14** — Content stays usable at **200%** zoom, without loss of information or horizontal scrolling for text.
- **A11Y-15** — Animations respect `prefers-reduced-motion` and can be turned off in the interface.
- **A11Y-16** — Clickable areas are at least 24 × 24 px.

## Mobile

- **A11Y-17** — Each interactive element has a label read by TalkBack (`accessibilityLabel`) and a role (`accessibilityRole`).
- **A11Y-18** — Text sizes follow the system setting (dynamic type), without clipped text.
- **A11Y-19** — Touch targets are at least **48 × 48 dp**.
- **A11Y-20** — The web contrast, color and animation rules also apply to mobile.

## Verification

- **A11Y-21** — Each PR that changes an interface is tested **with the keyboard** by its author. A new screen is also tested with a **screen reader** (NVDA or VoiceOver on the web, TalkBack on mobile).
- **A11Y-22** — Component tests include an automatic axe check (see `TEST-08`).
- **A11Y-23** — A known, unfixed accessibility limitation is noted in the accessibility statement, with an open issue.
