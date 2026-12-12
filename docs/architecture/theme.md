# Theme & Design System

## Reference
`docs/design-system.md` (§V2 first) — read before any UI changes. Design system v2 tokens: `src/theme/v2.ts`; components: `src/components/v2/`.

## Files
- `src/theme/colors.ts` — brand pink #EC4899, yellow #FACC15, scales 50-700
- `src/theme/typography.ts` — title (28/700), subtitle (18/600), body (15/500), caption (12/600)
- `src/theme/spacing.ts` — xs:6, sm:10, md:16, lg:22, xl:28, xxl:36. Radii: sm:20, lg:35

## Color rule
70% neutrals / 20% pink / 10% yellow

## Shadow presets (legacy; v2 uses `V2_SHADOW` in `src/theme/v2.ts`)
base, card, drawer, CTA pink, card accent amber, day pill, toast, celebration, dropdown, range row

## Usage
Imported by 32 screens + 20 components. Theme token changes affect the entire app visually.
