# Public website design

The user is browsing opportunities in daylight or at home in the evening; the site follows their device appearance.

Use the existing Inter font, forest green and cream identity, with restrained blossom accents. Neutrals are tinted green. Shared surface, text, border and focus tokens live in website/experience.css. Preserve the identity of the existing photos and program illustrations.

Use crisp rounded controls, quiet separators, and purposeful Liquid Glass on metrics and navigation. The adaptive BN pointer merges into small controls, attracts them toward the pointer and springs them back on exit, stays sharp over graphs and highlights map regions. Text selection and insertion carets remain available. The BN mouse pointer stays visible over site text and fields, including while typing; explicit accessibility preferences retain the native fallback. Default to CSS transitions. Anime.js owns only the chapter explorer entrance; the existing Motion layer owns the existing hero. ECharts owns chart updates. Respect reduced motion across all three.

Charts use one metric with one unit per view, a public source label, a persistent text/table alternative, and no invented historical comparisons. Device appearance initializes before styles paint, follows OS changes in System mode, and may be overridden explicitly.

## Spacing

Public pages share `website/spacing.css`, loaded after component styles. Its 4px scale uses semantic tokens (`--space-xs` through `--space-4xl`) and responsive roles for page gutters, section separation, card insets and content groups. Related controls use 8–16px gaps; cards use 24px insets on phones and up to 32px on larger screens; major sections use 64–112px vertical space. Headings sit 16px from their supporting copy, with 32–48px before the next content group. Gutters step from 20px on phones to 32/48/64px on larger viewports. This deliberately avoids making every gap equal.

The shared sheet covers the homepage, journal, receipts, dialogs and form controls. Native third-party embed content keeps its own layout. Borders, optical offsets, artwork positioning and animated pointer geometry are not rounded to the spacing scale. Preserve the subtle foreground leaf overlap and the mask-only reveal.

Reference: [UX Planet's 4-point spacing guide](https://uxplanet.org/principles-of-spacing-in-ui-design-a-beginners-guide-to-the-4-point-spacing-system-6e88233b527a).
