# Movie Rental UX theme

The supplied BMA Ready brand board is the visual reference. Apply its light palette, Inter typography, rounded controls, and thin outlined icons to Movie Rental branding. Use movie-related subjects for icons or illustrations where they help a renter complete a task.

## Tokens

[design/theme.css](../design/theme.css) owns the palette and semantic tokens for mockups and the React app.

| Reference color | Value | Role |
| --- | --- | --- |
| BMA Green | `#0B6B4D` | Primary actions, links, and focus ring |
| Teal | `#10B981` | Selected and positive accents |
| Mint | `#D1FAE5` | Secondary controls and available status background |
| Amber | `#FBBF24` | Attention accents |
| Sand | `#FFF6D6` | Rented or warning status background |

Use white surfaces, dark green text, soft borders, and restrained shadows. Use Inter with a system sans-serif fallback. Use English for headings, labels, status text, and messages.

## Components and accessibility

- Give the catalog and Active Rentals clear labels. Use a compact segment control if both views share a page.
- Use green with white text for the primary action, mint with dark green text for secondary actions, and a green outline for bordered actions.
- Label availability chips “Available” or “Rented”. Use icon and color as supporting cues.
- Use an offset, visible focus ring. Keep interactive controls at least 44px high and preserve keyboard operation and text resizing.
- Use a contrast target of at least 4.5:1 for normal text and 3:1 for visible control boundaries and focus indicators. Check handoff screens at desktop and 320px widths.

Follow the [shared design standard](../foundation/docs/DESIGN_STANDARD.md) and [visual constraints](../foundation/docs/VISUAL_UX_CONSTRAINTS.md) for the first UI handoff.
