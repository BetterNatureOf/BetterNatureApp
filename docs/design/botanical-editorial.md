# BetterNature botanical editorial

The opening keeps the approved “Care for people. Care for our planet.” headline and one chapter action. The generated produce, saplings and water composition is illustrative artwork, not a photograph of BetterNature operations. Pink identifies people and the primary action; green and teal distinguish planet. Detailed organizational information stays below the opening.

## A. Likely friction to address

These are design hypotheses, not measured conversion losses.

| Before | After | Reason |
| --- | --- | --- |
| Several competing treatments and explanatory copy over the crate | One headline and chapter action, without a text panel | Reduce competing choices; [Hick’s Law](https://lawsofux.com/hicks-law/). |
| Decorative hover behavior without an equivalent touch action | Optional decorative circular reveal; static presentation on touch devices and under reduced motion | Essential meaning must remain available without hovering; [WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/). |
| Two visible appearance controls in an expanded menu | One icon expands to System, Light and Dark choices | Familiar preferences with visible selection and feedback; [usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/). |

## B. Section recommendations and implementation

- Opening: real HTML type, transparent full-width botanical artwork, controlled foliage layering, one chapter action. No fabricated testimonial, activity image, scarcity message or outcome.
- Reveal: smaller 100px circle, 18px feather, coordinates converted into artwork space. The image beneath shows roots and soil. An SVG stream has moving highlights while visible; movement stops under reduced motion. The second image loads on intent, not on initial page load. The user requested removing the reveal button; touch and reduced-motion presentations retain the complete base illustration without a hidden essential action.
- Navigation: preserve Mission, Programs, Impact, Chapters and Partner, account actions and compact menu. One appearance picker opens on mouse hover or tap and supports keyboard arrows/Escape. Device default and explicit saved preferences use the existing theme tokens.
- Programs: consistent text/name then logo order for IRIS, Evergreen and Hydro. Keep the original program content, status and signup destinations.
- Participation: selected tabs use one moving background, with immediate keyboard feedback. Buttons have pressed, busy, disabled and success states. Share cancellation does not report success.
- Trust: retain founders, actual LinkedIn destinations, chapter directory, explained impact totals and the native official Instagram embed. Keep illustrative hero imagery labeled as illustration.

## C. Implemented wireframe

Navigation → small organization label → two-line headline → Find your chapter → full botanical artwork with optional reveal → mission → three programs → reported impact/Instagram → participation → chapter directory/map → founders → donation/signup/journal.

The implementation is in `website/index.html`, `botanical.css`, `botanical.js`, `appearance.js`, `interaction-polish.js` and the existing renderer. It retains the vanilla site stack.

## D. Priorities

- This week: verify phone through ultrawide layouts, browser resizing, keyboard controls, contrast scans, reduced motion, lazy asset loading and failure states. Keep the current local preview available during review.
- This month: collect privacy-conscious real-user performance and chapter-entry data if analytics is authorized; replace illustration only when authentic activity photography is available and approved.
- Later: assess any new interaction against chapter discovery, page speed and comprehension before adding more effects.

## E. First experiment

Hypothesis: the botanical opening increases completed chapter discovery without reducing comprehension. Compare the approved photographic opening with this botanical opening. Primary metric: visitors who open a chapter detail after entering through the hero action. Guardrails: mobile abandonment, accessibility regressions, loading performance and people correctly identifying the organization’s work. Do not claim an improvement without adequate observations.

## References and implementation boundaries

- [SegmentUI Hover Reveal](https://segmentui.com/uikit/hover-reveal): publicly described two-image circle and feather controls. Its Pro source package was not imported or purchased; the reveal is independently implemented.
- [Dqnamo tactile button](https://www.dqnamo.com/lab/tactile-button) and [dynamic button](https://www.dqnamo.com/lab/dynamic-button): inspiration for physical feedback and honest action states.
- [Watermelon tabs](https://ui.watermelon.sh/animated-components/category/tabs): selected-background movement adapted to the existing native tabs. No React framework added to this vanilla site.
- [Framer University theme toggle](https://framer.university/resources/dark-light-color-theme-toggle-in-framer): page-wide theme behavior, adapted to existing tokens and system preference. This is not a Framer migration.
- [Fitts’s Law](https://lawsofux.com/fittss-law/): comfortably spaced targets. The design brief’s 44px target goal is stricter than WCAG 2.2 AA’s 24px target criterion; do not conflate them.
- [Web Vitals](https://web.dev/articles/vitals): LCP ≤2.5s is a target. Automated local checks and compressed image sizes do not establish field performance.

## Artwork provenance

Generated with OpenAI image generation for this project on December 2, 2026. Production copies are `website/images/botanical-garden.webp` and `website/images/botanical-roots.webp`; both retain alpha transparency and derive from 1536×1024 originals.

Base direction: photorealistic transparent botanical still life with a weathered produce crate, apples, carrots and chard, two native saplings with rootballs, a glass of water and a tall flowering branch at the right; preserve open upper-left space for real HTML type. Alternate direction: preserve camera and composition while exposing golden root systems, soil, groundcover and a water ribbon. The flowing SVG highlight layer is authored code, separate from the generated image.

Original images remain under `/Users/satvikkoya/.codex/generated_images/01a1b953-80c1-7c03-b025-b8bf00542a4b/`: `exec-61b6922f-5343-4fef-a306-6cd3bb884b58.png` and `exec-6a3e27d2-a04a-4859-a75b-bb9c128deeb8.png`.

## Logo intro and browser navigation

The actual blossom logo resolves from a muted mark and traced circular contour to full color, inspired by [Dqnamo’s Logo Trace Loader](https://www.dqnamo.com/lab/logo-trace-loader). The implementation uses the existing logo asset with native SVG/CSS, without adding React to the site. It waits for the opening art, logo, fonts and initial content, with a roughly two-second minimum and a bounded fallback. Offscreen Instagram and maps retain lazy loading. With JavaScript unavailable there is no overlay; reduced motion shows a static mark. Navigation stays visible from tablet-width browser layouts upward and moves onto a second row when space is tight.

The loading mark also traces the original tree: 42 contour paths (626 simplified points) were extracted from the dark trunk and branches in `logo.png`, rather than substituting another tree icon. Its wordmark uses the platform system font, a 600 weight and tighter tracking. Reduced motion shows the complete mark without tracing.

## Navbar and tactile controls

[Watermelon’s macOS Sidebar](https://ui.watermelon.sh/animated-components/macos-sidebar) and [Inline Overflow](https://ui.watermelon.sh/animated-components/inline-overflow) informed the in-place width disclosure: the five web links remain on one row and contract their spacing as appearance options expand. Fixed letter sizes and native navbar hit targets avoid glyph resampling and stale magnetic-pointer geometry. [Dqnamo’s Dynamic Button](https://www.dqnamo.com/lab/dynamic-button) informed existing contextual label/width transitions, while its tactile-button direction is reflected in restrained rims, inset light, shallow depth and pressed feedback. These are native adaptations to the existing site, rather than imported React components.

The reveal’s exit now retains its radial mask and immediately hides the alternate layer, preventing an unmasked fade-out flash. The loading wordmark is larger and uses the shared green accent token.
