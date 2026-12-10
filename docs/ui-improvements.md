# Chronos UI design decisions and references

## Design decisions and references

Chronos uses an academic workbench aesthetic: warm paper (`#f5f4f0`, with `#fafaf7` for sidebar and split-panel navigation surfaces), dark ink (`#202c39`), restrained teal (`#17675f`), readable muted text (`#596373`), solid white surfaces and quiet rules (`#dddbd4`). Georgia supplies system serif display headings; the bundled Plus Jakarta Sans supplies operational headings, body text and controls. New account SVG icons replace runtime use of the large symbols font while preserving tracked font source assets and notices.

The design avoids generic "AI slop" patterns without task value: glass and decorative gradients, identical oversized metric cards, excessive nested containers, fake chrome headers, marketing feature blurbs on utility screens, tiny operational text, vague copy, hidden destinations, and incomplete state feedback. Cards are reserved for meaningful independent records or tasks; ordinary rows and forms use clean spacing and hairline dividers.

Sources consulted on 28 October 2026:

- Huei-Hsin Wang and Megan Brown, NN/g, [Good from Afar, But Far from Good: AI Prototyping in Real Design Contexts](https://www.nngroup.com/articles/ai-prototyping/).
- Sarah Gibbons and Kelley Gordon, NN/g, [Why Does a Design Look Good?](https://www.nngroup.com/articles/why-does-design-look-good/), and Kelley Gordon, [5 Principles of Visual Design in UX](https://www.nngroup.com/articles/principles-visual-design/).
- Page Laubheimer, NN/g, [Executing UX Animations](https://www.nngroup.com/articles/animation-duration/). Motion is limited to short state changes: approximately 150 ms control feedback, 160–180 ms page/dialog/toast entry, and 250 ms sidebar layout transitions; reduced-motion preferences suppress nonessential motion.
- W3C WAI, [Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [WCAG 2.2 Understanding](https://www.w3.org/WAI/WCAG22/understanding/), including contrast, reflow, titles and motion.
- GOV.UK, [Headings](https://design-system.service.gov.uk/styles/headings/), and Kara Pernice, NN/g, [Layer-Cake Pattern of Scanning](https://www.nngroup.com/articles/layer-cake-pattern-scanning/).
- InterfaceKit, [What makes a website look AI-generated?](https://blog.interfacekit.io/what-makes-a-website-look-ai-generated) and [How to Make UI Not Look AI-Generated](https://guides.interfacekit.io/make-ui-not-look-ai-generated).

## Implemented design conventions

- **Reserve a room (10 December 2026)**: Following the user's supplied screenshot,
  place date, duration, attendance and facilities beside the calendar at desktop
  widths, stacking them below it on smaller screens. Availability loads on entry
  and updates with valid selections without a search submission. Keep input focus,
  reset result pagination and start-time selections when filters change, and pause
  searches for invalid input. The optional refresh action still reloads live data.
  Request a hall uses the same layout and automatic availability updates. Hall
  request submission still requires explicit confirmation and staff approval.
  Booking and approval rules are unchanged. No new external design source was used.

- **Shared shell**: Full-height desktop sidebar (`#fafaf7`) with `Chronos` branding, edge collapse toggle, coordinated 250 ms width/offset/label transitions, and vertical account options menu. Mobile navigation drawer displays `Chronos` and exposes `Sign out` directly beside account details. The root reserves `scrollbar-gutter: stable` so modal scroll locking does not shift page geometry.
- **Account access (`/login`, `/reset-password`)**: Warm-paper (`#fafaf7`) desktop split panel with `Chronos` mark, a small teal accent rule (`h-0.5 w-10 bg-accent`) above the editorial serif statement, and Cairo time (`Africa/Cairo`) footer. The right side presents an unboxed minimal form (`max-w-[440px] xl:max-w-[460px]`) framed by top and bottom `border-line` hairlines, explicit field labels, 16 px input text, subtle SVG icons, one password-reset entry point, no email-domain toggle buttons, and a paste-friendly six-digit reset code input.
- **Home, profile & notifications**: Today's work comes first, profile details are compact, notification records use list separators, and actions identify their target. Errors persist until dismissed; non-error toasts pause dismissal while hovered or focused.
- **Timetable & registered schedule**: Compact, keyboard-operable calendar tiles show code/type/time/room; a modal exposes full meeting details. Day list remains complete and is the initial phone presentation. Registered schedule shows readable term name/year, student-type-aware allocation label, and accurate non-final workflow text.
- **Wallet, transcript, preferences & requests**: Phone wallet records keep context and resulting balance together, while desktop/tablet tables use a named keyboard-scrollable region. Swap withdrawal requires target-specific confirmation and exposes errors inside the dialog.
- **Student records**: Width-aware filter grids (`repeat(auto-fit, minmax(14rem, 1fr))`), debounced 250 ms search that keeps existing results mounted while updating, native table semantics with local horizontal scrolling, phone record cards below 768 px, and compact student details inside the shared animated dialog with a persistent close action.
- **Catalogue, offerings, terms, advisors & schedule templates**: Quiet inline counts, clear filters, stateful course choices, searchable named prerequisites, Cairo date guidance, field/row-associated offering errors, and human-readable teaching group selectors for schedule templates.

Implementation entry points: [theme](../apps/web/src/style.css), [shared styles](../apps/web/src/shared/ui/styles.ts), [workspace](../apps/web/src/app/WorkspaceLayout.tsx), [route metadata](../apps/web/src/app/RouteMetadata.tsx), [dialog primitive](../apps/web/src/shared/ui/Dialog.tsx), and the page-area folders described in [architecture](architecture.md).
