---
name: Movie Rental
description: A light movie rental interface based on the project theme.
status: final
updated: '2026-12-01'
---

# Movie Rental visual design

## Brand & Style

Use the [project theme](../docs/UX_THEME_FOUNDATION.md) and its [shared stylesheet](theme.css). The preview adapts the reference board's white surfaces, green actions, mint accents, rounded corners, and outline icon treatment for Movie Rental.

## Colors

Use the dark project green for the selected navigation link, primary action, and focus indicator. Movie status uses the mint Available chip and the sand Rented chip. Both carry a text label.

## Typography

Use Inter with a system fallback. Keep the view heading prominent and use the movie title as the primary label in each row. Action and status text stay at readable sizes across viewports.

## Layout & Spacing

Use one centered content column. A segmented navigation control sits above the view heading and movie list. Movie rows align title, status, and action at desktop width and wrap to two rows on narrow screens.

## Shapes

Use the theme's panel radius for the list container, control radius for links and buttons, and pill radius for status chips. The filmstrip mark is the visual cue for the catalog.

## Components

The catalog shows an availability chip for every title and a green Rent button for an available title. Active Rentals shows a green-outlined Return button. Place confirming or recoverable feedback near the list heading.

The [browser preview](page/index.html) shows the approved Catalog and Active Rentals layouts.
