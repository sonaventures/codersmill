---
title: "Component Styling"
description: "Give a component's elements the classes from your theme groups."
sidebar:
  order: 9
---

Give the elements of a component the classes from your theme groups: CTA
buttons, accent buttons and links, buttons, icons, cards, and form fields.
Choose a style for an element from the presets, or type classes. The blocks
carry marker classes that say what each element is (see below); each element
shows its marker and a suggested style, and applying a style replaces the
marker.

The component opens in the theme its page uses, so the preview looks like the
site. Without a page, it takes the theme of the first page that has it.
**Theme**, **Area**, and **Mode** at the top of the palette switch the preview
to another theme group, area (hero or section), or light and dark. A theme you
pick stays while you open other components, until you choose another page.
These only change the preview, not the component file.

Inside a card or subsection, the style list starts with that card's own
styles, e.g. **Card 01 accent 1 button** or **Card 01 H3 heading color**. They
take the colors set for the card in the Theme Builder (**Cards &
subsections** and the card's text and accent groups); a color left on **Theme
default** there is the section's. They write the same classes as the plain
styles, because the card's background class is what switches the colors. So
give the container its **Card 01–03** or **Subsection** style first. Accent 3
and the CTA buttons are the same inside and outside a card.
