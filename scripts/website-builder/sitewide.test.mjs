import assert from "node:assert/strict";
import test from "node:test";
import {
  createDefaultSitewideThemes,
  parseSitewideCss,
  sitewideCss,
} from "../../src/data/website-builder/sitewide.ts";

test("sitewide.css round-trips CTA colors in both themes", () => {
  const themes = createDefaultSitewideThemes();
  themes.light.ctaPrimary = "var(--color-sky-600)";
  themes.light.ctaTertiaryHover = "#ABCDEF";
  themes.dark.ctaSecondaryText = "transparent";
  const css = sitewideCss(themes);
  assert.match(css, /--cta-01: var\(--color-sky-600\);/);
  assert.doesNotMatch(css, /--cta-01-text/);
  const restored = parseSitewideCss(css);
  assert.equal(restored.light.ctaPrimary, "var(--color-sky-600)");
  assert.equal(restored.light.ctaTertiaryHover, "#abcdef");
  assert.equal(restored.dark.ctaSecondaryText, "transparent");
  assert.equal(restored.dark.ctaPrimary, "theme");
});

test("sitewide.css rules turn off while the Theme Builder previews", () => {
  const css = sitewideCss(createDefaultSitewideThemes());
  assert.match(css, /:root:not\(\[data-sitewide-preview\]\):not\(\[data-theme="dark"\]\) \{/);
  assert.match(css, /:root:not\(\[data-sitewide-preview\]\)\[data-theme="dark"\] \{/);
  assert.deepEqual(parseSitewideCss(""), createDefaultSitewideThemes());
});

test("sitewide.css rejects values the builder cannot show", () => {
  const css = sitewideCss(createDefaultSitewideThemes()).replace(
    '[data-theme="dark"] {',
    '[data-theme="dark"] {\n  --cta-02: red;',
  );
  assert.throws(() => parseSitewideCss(css), /--cta-02/);
});

test("each builder replaces only its own section of sitewide.css", async () => {
  const { readSitewideSection, writeSitewideSection } = await import(
    "../../src/data/website-builder/sitewide.ts"
  );
  const themes = createDefaultSitewideThemes();
  themes.light.ctaPrimary = "var(--color-sky-600)";
  const typography = "/* typography-builder: x */\n\nh1 {\n  font-weight: 700;\n}";
  let css = writeSitewideSection(sitewideCss(themes), "typography", typography);
  assert.equal(readSitewideSection(css, "typography"), typography);
  // The Theme Builder saving colors keeps the typography.
  themes.light.ctaPrimary = "var(--color-sky-700)";
  css = sitewideCss(themes, css);
  assert.equal(readSitewideSection(css, "typography"), typography);
  assert.equal(parseSitewideCss(css).light.ctaPrimary, "var(--color-sky-700)");
  // The Typography Builder saving keeps the colors.
  css = writeSitewideSection(css, "typography", "h2 {\n  font-weight: 600;\n}");
  assert.equal(parseSitewideCss(css).light.ctaPrimary, "var(--color-sky-700)");
  assert.ok(css.indexOf("sitewide: colors") < css.indexOf("sitewide: typography"));
  // A file from before the sections existed holds only colors.
  const older = "/* header */\n" + readSitewideSection(sitewideCss(themes), "colors");
  assert.equal(parseSitewideCss(older).light.ctaPrimary, "var(--color-sky-700)");
  assert.equal(readSitewideSection(older, "typography"), "");
  assert.throws(
    () => readSitewideSection("/* sitewide: typography */\nh1 {}", "typography"),
    /end marker/,
  );
});

test("the header and footer are styled sitewide in sw-header / sw-footer", async () => {
  const {
    createDefaultSitewideAreas,
    parseSitewideAreas,
    sitewideAreasCss,
    writeSitewideSection,
    readSitewideSection,
  } = await import("../../src/data/website-builder/sitewide.ts");
  const styles = createDefaultSitewideAreas();
  styles.colors.light.header.background = "var(--color-sky-900)";
  styles.colors.dark.footer.text = "#abcdef";
  styles.colors.light.header.svgFill1 = "var(--color-sky-500)";
  styles.colors.light.footer.selectionBackground = "var(--color-yellow-200)";
  styles.typography.footer = { h2: { "text-transform": "uppercase" } };
  const section = sitewideAreasCss(styles);
  const light =
    ':root:not([data-sitewide-preview]):not([data-theme="dark"]) .sw-header {';
  const header = section.slice(section.indexOf(light), section.indexOf("}", section.indexOf(light)));
  assert.match(header, /--canvas-header: var\(--color-sky-900\);/);
  // Like a theme group class, it maps onto the shared 01 variables too.
  assert.match(header, /--canvas-01: var\(--color-sky-900\);/);
  assert.match(header, /--ink-01-svg-01: var\(--color-sky-500\);/);
  assert.match(header, /background-color: var\(--canvas-header\);/);
  assert.match(section, /\[data-theme="dark"\] \.sw-footer \{[^}]*--ink-footer: #abcdef;/);
  assert.match(section, /\.sw-footer ::selection,/);
  assert.match(section, /\.sw-footer h2 \{\n {2}text-transform: uppercase;\n\}/);

  const css = writeSitewideSection(sitewideCss(createDefaultSitewideThemes()), "areas", section);
  assert.ok(css.indexOf("sitewide: colors") < css.indexOf("sitewide: areas"));
  const restored = parseSitewideAreas(css);
  assert.equal(restored.colors.light.header.background, "var(--color-sky-900)");
  assert.equal(restored.colors.dark.footer.text, "#abcdef");
  assert.equal(restored.colors.dark.header.background, "theme");
  assert.deepEqual(restored.typography.footer, styles.typography.footer);
  // The other sections are kept when the areas change.
  assert.ok(readSitewideSection(css, "colors"));
  assert.deepEqual(parseSitewideAreas(""), createDefaultSitewideAreas());
  assert.throws(
    () =>
      parseSitewideAreas(
        css.replace("var(--color-sky-900)", "red").replace(
          encodeURIComponent("var(--color-sky-900)"),
          "red",
        ),
      ),
    /invalid background/,
  );
});

test("sitewide.css keeps the content width and the header and footer widths", async () => {
  const {
    createDefaultSitewideAreas,
    parseSitewideAreas,
    parseSitewideLayout,
    sitewideAreasCss,
    sitewideLayoutCss,
    writeSitewideSection,
  } = await import("../../src/data/website-builder/sitewide.ts");
  const styles = createDefaultSitewideAreas();
  styles.widths.header = "100%";
  let css = sitewideCss(createDefaultSitewideThemes());
  css = writeSitewideSection(css, "areas", sitewideAreasCss(styles));
  css = writeSitewideSection(css, "layout", sitewideLayoutCss("72rem"));
  assert.match(css, /\/\* sitewide: layout \*\/\n:root \{\n  --container-site: 72rem;\n\}/);
  assert.ok(css.indexOf("sitewide: layout") < css.indexOf("sitewide: colors"));
  assert.match(
    css,
    /:root:not\(\[data-sitewide-preview\]\) \.sw-header \{\n  --container-site: 100%;\n\}/,
  );
  assert.doesNotMatch(css, /\.sw-footer \{\n  --container-site/);
  assert.equal(parseSitewideLayout(css), "72rem");
  assert.deepEqual(parseSitewideAreas(css).widths, { header: "100%" });
  // Leaving the width on the default removes the section.
  const cleared = writeSitewideSection(css, "layout", sitewideLayoutCss(""));
  assert.doesNotMatch(cleared, /sitewide: layout/);
  assert.equal(parseSitewideLayout(cleared), "");
  assert.throws(() => sitewideLayoutCss("72rem; color: red"));
  assert.throws(() =>
    parseSitewideLayout("/* sitewide: layout */\n:root { --container-site: calc(1px); }\n/* end sitewide: layout */"),
  );
});

test("the sitewide header and footer style their form fields and SVG types", async () => {
  const { createDefaultSitewideAreas, sitewideAreasCss } = await import(
    "../../src/data/website-builder/sitewide.ts"
  );
  const styles = createDefaultSitewideAreas();
  styles.colors.light.header.label = "var(--color-sky-700)";
  styles.colors.light.header.inputPlaceholder = "#abcdef";
  styles.colors.dark.header.navSvgFillHover = "var(--color-amber-300)";
  styles.colors.light.header.svgIcon2Stroke = "var(--color-rose-500)";
  const css = sitewideAreasCss(styles);
  const light =
    ':root:not([data-sitewide-preview]):not([data-theme="dark"]) .sw-header {';
  const header = css.slice(css.indexOf(light), css.indexOf("}", css.indexOf(light)));
  assert.match(header, /--ink-header-label: var\(--color-sky-700\);/);
  assert.match(header, /--ink-01-label: var\(--color-sky-700\);/);
  assert.match(header, /--ink-01-placeholder: #abcdef;/);
  // The header's fields read those variables, like a theme group area's.
  assert.match(css, /:where\(\.sw-header\) label \{\n {4}color: var\(--ink-01-label, var\(--ink-01\)\);/);
  assert.match(css, /:where\(\.sw-header\) ::placeholder \{/);
  // SVG rules only for the colors chosen, in their theme.
  assert.match(
    css,
    /\[data-theme="dark"\] :where\(\.sw-header\) :is\(a, button, summary\):is\(:hover, :focus-visible\) \.nav-svg \{\n {4}fill: var\(--ink-header-nav-svg-fill-hover\);/,
  );
  assert.match(css, /:where\(\.sw-header\) \.svg-2 \{\n {4}stroke: var\(--ink-header-svg-2-stroke\);/);
  assert.doesNotMatch(css, /\.sw-header\) \.button-svg/);
  // Iconify icons with the class take the fill colors as their color.
  assert.match(
    css,
    /:is\(a, button, summary\):is\(:hover, :focus-visible\) \[class\*="icon-\["\]\.nav-svg \{\n {4}color: var\(--ink-header-nav-svg-fill-hover\);/,
  );
  // The footer does too, with its own colors.
  assert.match(css, /:where\(\.sw-footer\) label \{/);
  const footer = createDefaultSitewideAreas();
  footer.colors.light.footer.svgIconFill = "var(--color-sky-200)";
  assert.match(
    sitewideAreasCss(footer),
    /:where\(\.sw-footer\) \.svg \{\n {4}fill: var\(--ink-footer-svg-fill\);/,
  );
});

test("sitewide text and heading colors set the page's and every section's default", async () => {
  const { sitewideColorsCss } = await import(
    "../../src/data/website-builder/sitewide.ts"
  );
  const themes = createDefaultSitewideThemes();
  themes.light.siteH1 = "var(--color-sky-900)";
  themes.dark.siteText = "#ABCDEF";
  const css = sitewideColorsCss(themes);
  assert.match(css, /--ink-page-first-header: var\(--color-sky-900\);/);
  for (const n of ["01", "02", "03", "04", "05", "06"])
    assert.match(css, new RegExp(`--ink-${n}-h1: var\\(--color-sky-900\\);`));
  // Not the hero, which keeps its own colors.
  assert.doesNotMatch(css, /--ink-hero/);
  assert.match(css, /--ink-page: #ABCDEF;/);
  assert.match(css, /--ink-06: #ABCDEF;/);
  const restored = parseSitewideCss(sitewideCss(themes));
  assert.equal(restored.light.siteH1, "var(--color-sky-900)");
  assert.equal(restored.dark.siteText, "#abcdef");
  assert.equal(restored.light.siteH2, "theme");
});

test("the site defaults typography is weak and turns off while previewing", async () => {
  const {
    parseSitewideTypography,
    sitewideTypographyCss,
    writeSitewideSection,
  } = await import("../../src/data/website-builder/sitewide.ts");
  const config = {
    version: 1,
    defaults: { h1: { "font-size": "2.25rem" }, p: { color: "#334155" } },
    sections: {},
  };
  const section = sitewideTypographyCss(config);
  assert.match(
    section,
    /:where\(:root:not\(\[data-sitewide-preview\]\)\) h1 \{\n {2}font-size: 2\.25rem;\n\}/,
  );
  const css = writeSitewideSection(
    sitewideCss(createDefaultSitewideThemes()),
    "typography",
    section,
  );
  assert.deepEqual(parseSitewideTypography(css), config);
  assert.deepEqual(parseSitewideTypography(""), {
    version: 1,
    defaults: {},
    sections: {},
  });
});
