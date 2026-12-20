---
title: "Theme Builder"
description: "Build theme groups: colors, typography, accents, cards, corner radii, widths, and SVG types for each area."
sidebar:
  order: 5
---

Build a **theme group**: colors for the page, the hero, and six sections, in
both light and dark mode. Click any element in the preview to jump to its
color control. Saving a group writes it to `theme-groups.json` and its classes
to `groups.css`: `sg-<group>-page`, `sg-<group>-hero`, and
`sg-<group>-section-1` through `sg-<group>-section-6`.

Each class sets its area's colors and maps them onto the elements inside it:
the outer element's background, border, and shadow color, then `p`, `h1`–`h4`,
`strong`, `em`, `code`, `pre`, `label`, form fields, placeholders, focus,
`blockquote`, and `hr`. These rules sit in Tailwind's base layer, so a color
utility on a component's element still wins.

Every background color, such as an area's or a card's background or hover
background, also has an **Opacity** slider. Below 100%, the color is saved as
`color-mix(in srgb, <color> 80%, transparent)`, so what is behind it shows
through. A background left on **Theme default** or **None** has no opacity to
set.

Each area also has three **accents**, Accent 1–3, for its buttons and
action links. Each accent has eight colors: background, border, text, and
shadow, a hover / focus background, border, and text, and an active
(pressed) border. Their variables
name the area and the accent, e.g. `--accent-01-02-hover-border` is Accent
2's hover / focus border in Section 01. Left on **Theme default**, hover /
focus colors use the accent's own colors, the active border uses the hover /
focus border, Accent 2 and 3 use Accent 1's
border and shadow, Accent 2 takes the area's background and text, and Accent
3 is a text link in the area's focus color.

To change a card's background in the page, hero, or a section, click an empty
part of the card in the preview, or choose the area and use **Cards &
subsections**. Its hover and active (pressed) backgrounds, border, and shadow
are beside it. Left on **Theme default**, active uses the hover background,
and hover the card's normal one. The variables name the
area and the card, e.g. `--canvas-hero-card-01`. Left on **Theme default**, a
card takes its area's background. On the site, the color shows on containers
with a Card 01–03 or Subsection style from Component Styling.

Each card (Card 01–03) and the subsection in the page, hero, and section
areas also styles its own content: paragraph text, H2, H3, strong, em, pre,
muted, highlight, quote, and inline code colors, and inline code and code block backgrounds (`--ink-03-card-02-h2` is Card 02's H2 in
Section 03). Left on **Theme default**, they are the area's colors. A card is
found by the background class from Component Styling's card and subsection
presets (`bg-canvas-01-card-02`, `bg-canvas-01-subsection`), and
[`cards.css`](https://github.com/sonaventures/codersmill/blob/main/src/styles/utilities/cards.css) swaps the area's text colors
for the card's inside it.

Each card and the subsection also has its own **Accent 1 and Accent 2**, with
the same eight colors (`--accent-hero-card-01-02-hover` is Card 01's Accent 2
hover / focus background in the hero). Left on **Theme default**, they are
the area's accents. Inside a card, `cards.css` swaps the area's Accent 1 and 2
for the card's, so the Accent 1 and Accent 2 presets (`bg-accent-01-01`,
`bg-accent-01-02`, ...) follow the card. Accent 3 stays the area's.

A group also holds:

- **Corner radii** for sections, cards, subsections, accent buttons, and CTA
  buttons (`--radius-section` and the rest, used by `rounded-section`,
  `rounded-card`, `rounded-subsection`, `rounded-accent`, and `rounded-cta`).
- **Content widths** for any area (`--container-site`, used by `max-w-site`).
- **SVG types**: a fill, stroke, hover/focus, and active color for SVGs with
  the `svg` (SVG icon 1), `svg-2` (SVG icon 2), `nav-svg`, `button-svg`, or
  `anchor-svg` class. An SVG type left on **Theme default** keeps the SVG's
  own colors.

Some styles are **sitewide** instead, saved to `sitewide.css` with **Save to
sitewide.css** and applied whatever group a page uses: the Global area's CTA
01–03 colors and its text and heading colors, the site defaults typography,
the header and footer (`sw-header`, `sw-footer`), and the site's content
width.

The Global area's **text and heading colors** (paragraph text and H1–H4) are
the theme default for the page and sections 01–06; the hero keeps its own. A
theme group area left on **Theme default** uses them, and one that sets its
own color keeps it.

The header and footer also have form field colors (label, input text,
background, border, placeholder, and focus) and the SVG types, like a theme
group's areas. In the preview, the header's menu headers and the footer's menu
links show Accent 1 (the header's with Nav SVG arrows); Contact and Subscribe
are Accent 2 beside an Accent 3 link; and each has a field and two icons (SVG
icon 1 and 2). Click any of them to edit its colors.

Groups are kept in the browser and in the project's `theme-groups.json`, and
can be exported and imported as JSON (format version 39; older files still
load, with their accent colors moved to the new names and their card text
color given to every card).

## Typography

The **Typography** tab sets fonts, sizes, weights, line height, letter and
word spacing, style, case, and color for headings, paragraphs, and other
text. Pick an area, then an element:

- **Site defaults (sitewide)** style every page: bare `h1`–`h6`, `p`, and the
  other elements, saved to the typography section of `sitewide.css`. They are
  as weak as a tag rule, so anything set for an area below wins.
- The **page, hero, and sections** are saved with the theme group and written
  to `groups.css`. **Within** narrows the rules to one card or the
  subsection.
- The **header and footer** are sitewide, saved to `sitewide.css`.

The **Accent 1–3** elements set the font of the accent buttons (the
background class of the Accent presets, `bg-accent-01-01` and so on), so an
accent link keeps the accent's font rather than the link's. **Menu header**
sets a site menu's top-level items (the `menu-header` class); **Eyebrow 1–3**
the `eyebrow-1` to `eyebrow-3` classes; **Subhead** the `subhead` class, for a
short line beneath a heading; **Input label** and **Input text** the
form fields' `label` and the text typed into `input`, `textarea`, and
`select`.
