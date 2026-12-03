# BetterNature mobile review — December 3, 2026

Scope: the public website in the current local botanical preview, not the separate account app. This is a design inspection and emulated-browser review. No visitor study, conversion analytics, field performance measurement or real-phone usability session was conducted. Scores and expected effects below are hypotheses, not measured losses or gains. The supplied brief is design guidance; existing user decisions about the minimal hero, visible account actions and logo intro take precedence over generic template recommendations.

## A. Verdict and five-second inspection

The first screen communicates a polished nature/community brand, but it does not fully explain food rescue or the volunteer role. The user intentionally removed the supporting sentence and shortened the action to “Explore”; that produces a calmer opening at the cost of specificity. The likely first impression is curiosity rather than an immediately understood service. A new visitor can identify the organization, see one chapter-entry action and recognize account/donation choices. Understanding the three programs requires scrolling. Neither comprehension nor trust has been tested with first-time visitors.

The strongest likely mobile friction is the intentionally requested roughly two-second logo intro: a usable opening is temporarily covered. It is retained as requested, with readiness checks and a timeout. Treat its effect as an experiment, not a conversion improvement. [Web Vitals](https://web.dev/articles/vitals) distinguish controlled lab checks from real-user performance; this work does not establish a Slow 4G LCP below 2.5 seconds.

## B. Inspection scorecard

Scores indicate this reviewer’s judgment of clarity and usability, not psychological measurements.

| Area | Desktop /10 | Mobile /10 | Reason |
| --- | ---: | ---: | --- |
| First-screen understanding | 6 | 6 | Brand and action are visible; exact work requires scrolling. |
| Attention | 7 | 7 | One hero action; optional science effects respond to intent. |
| Cognitive load | 7 | 7 | Progressive disclosure helps; some organizational paragraphs remain dense. |
| Action/friction | 7 | 7 | Chapter entry is direct; account forms belong to the separate app and were not audited here. |
| Trust | 7 | 7 | Actual founders, chapter data and explained totals; illustration is labeled as such. |
| Emotion/memory | 7 | 7 | Botanical identity is coherent; emotional response has not been user-tested. |
| Responsive layout | 8 | 8 | Phone cards, map and target checks pass in emulation; physical-device testing remains. |
| Ethics | 8 | 8 | No added fake urgency, fabricated activity proof or manipulative defaults. |
| Accessibility | 8 | 8 | Keyboard, touch fallback, reduced motion and scoped automated checks; not a full conformance claim. |

## C. Five prioritized hypotheses

| Friction | Principle | Action | Expected effect to test |
| --- | --- | --- | --- |
| The opening does not name the work | Recognition and [usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Test concise action-specific wording against the approved minimal opening. Do not reinsert copy without review. | Better first-visit comprehension. |
| A forced intro delays interaction | [Web Vitals](https://web.dev/articles/vitals) | Compare the requested intro with immediate entry. Keep timeout and no-JS fallback. | Lower early abandonment. |
| Small phone controls need careful tapping | [Fitts’s Law](https://lawsofux.com/fittss-law/) | Give primary controls 48px targets, spacing and a physical pressed state. | Fewer missed taps. |
| Hover-only explanations would exclude phones | [WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/) | Show metric explanations directly on phones; reveal on hover or keyboard focus on desktop. | Equivalent access to information. |
| Too many fixed elements would crowd the view | [Hick’s Law](https://lawsofux.com/hicks-law/) and proximity | Keep one sticky header; do not add the brief’s suggested sticky bottom bar simultaneously. | More unobstructed content and fewer competing actions. |

## D. Desktop-to-mobile content decisions

| Element | Decision | Mobile treatment and rationale |
| --- | --- | --- |
| Brand, theme, menu | KEEP | Familiar top-level controls, with keyboard and touch behavior. |
| Account/donation actions | KEEP | The user previously requested visible sign-in and sign-up. Retain a separate compact row rather than hiding authorized choices. |
| Five quick navigation links | COLLAPSE | Available in the phone menu; full web navigation remains visible at larger browser widths. |
| Headline | KEEP | Real HTML, scaled to the available width; no rasterized text. |
| Opening artwork | KEEP | Full composition in the mobile flow, with tap-based optional detail and normal scrolling. |
| Explore button | KEEP | Compact and 48px high. Its user-requested small width takes precedence over the brief’s generic full-width rule. |
| Hover cursor | CUT | A custom mouse bubble is not shown on touch devices. |
| Program details | MOVE | Stack name/details then project logo in a consistent reading order. |
| Metric explanations | KEEP | Visible without hover on phones. |
| Instagram | KEEP | Lazy native profile feed, responsive viewport, profile link and retry fallback. Its surrounding frame follows appearance. |
| Participation tracks | COLLAPSE | One selected track at a time, with accessible tabs. |
| Chapter chart | COLLAPSE | Existing mobile disclosure keeps the directory manageable. |
| Chapters | KEEP | Even-width horizontal cards with a next-card peek. |
| Map controls | MOVE | Above the large map rather than obscuring it. |
| Founder profiles | KEEP | Stack cards and preserve real names, portrait and LinkedIn links. |
| Donation checkout | COLLAPSE | Open only on explicit action; no automatic payment modal. |
| QR code | COLLAPSE | Keep direct app entry visible; disclose QR detail when needed. |
| Footer/journal | KEEP | Secondary navigation at the end of the reading flow. |

## E. 390px page blueprint

1. Brand/theme/menu, followed by the requested account-action row.
2. Small organization label, two-line headline, compact Explore action.
3. Botanical image; taps reveal optional ecological detail without intercepting a scroll.
4. Mission, then the three program sections in a single column.
5. Reported impact cards with their explanations visible, then source disclosure.
6. Theme-aware community feed with a clear external profile link.
7. Participation track, steps and one full-width track action.
8. Chapter disclosure/chart, search/filter tools, equal-width chapter rail and start-a-chapter action.
9. Food-security/fridge map with controls outside the map surface.
10. Founder profiles, donation action, account-role cards/direct app entry, journal and footer.

Use the existing 24px phone gutters, approximately 24–32px inside grouped content and 48–64px section spacing where those values fit the section. Keep larger gaps between groups than within them. Do not add a second sticky action layer.

## F. Copy decisions

Implemented opening: “Care for people. Care for our planet.” Action: “Explore,” with accessible label “Explore chapters.” This is the user’s approved minimal copy. A candidate for a later comprehension test is “Find a chapter.” Existing program and account copy remains factual; no new testimonial, urgency or claimed impact was invented. Dense mission text is a future editing candidate, not an unrequested factual rewrite.

## G. Implementation

Mobile adaptations are in `website/botanical.css`; the SVG scene is in `website/index.html`; optional mouse/touch behavior is in `website/botanical.js`. The phone buttons use the desktop material and palette, with a 3px physical edge, 2px pressed travel, 48px primary targets and explicit focus states. Search fields use 16px type and comfortable height. Participation/app-entry actions use full width where appropriate. The hero action remains compact to protect the artwork.

There is no local account form to restyle on this page: it links to the separate account app. No new fields, progress steps, validation claims or submission behavior were added. No haptic-device support is claimed; the tactile feedback is visual. The phrase “Kitchen UI” did not identify a specific usable source, so no library import or copied component is claimed.

## H. Quick wins

- Raised caps and a clear pressed state on phone controls — implemented.
- Larger tap targets and spacing — implemented for primary actions and filters.
- Phone explanations available without hover — implemented.
- Preserve reduced-motion and scrolling behavior for the optional artwork — implemented.

## I. Larger follow-up work

- Test comprehension of the minimal opening with real first-time visitors.
- Assess the separate signup app as its own task, including field count and delivery/error behavior.
- Collect authorized real-user performance measurements before claiming a speed target.
- Refine long mission copy with verified facts and user review.

## J. Three experiments

1. “Explore” versus “Find a chapter”: measure chapter detail opened after hero entry; guardrail first-visit comprehension.
2. Logo intro versus immediate entry: measure early abandonment and chapter engagement; guardrail perceived quality and loading reliability.
3. Mobile chapter chart collapsed versus initially open: measure successful chapter finding and time to a relevant result; guardrail accidental disclosure activations.

No analytics tooling or experiment platform has been installed as part of this work.

## K. Real-phone test script

1. One-handed: find your closest chapter and open its details. Observe missed taps, horizontal-rail discoverability and map/control obstruction.
2. Open the appropriate volunteer or business signup route. Observe whether the role distinction and transfer to the account app are understood; do not submit test personal data.
3. Switch appearance, restore device-following mode, then revisit. Observe whether click/tap, hold-to-Auto and the visible help are discoverable and whether the saved preference matches expectation.

Repeat on iOS Safari and Android Chrome, in bright light and with reduced motion enabled. These are proposed manual checks, not completed real-device results.
