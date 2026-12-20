import assert from "node:assert/strict";
import test from "node:test";
import { generateGroupCss } from "../../src/data/website-builder/group-classes.ts";
import {
  accentColorRoles,
  cardAccentColorRoles,
  cardCanvasRoles,
  cardInkColorRoles,
  createDefaultColors,
  defaultColorReference,
  defaultRadii,
  getColor,
  interactiveColorRoles,
  isBackgroundRole,
  isColorRoleVisible,
  isColorValue,
  mergeThemeGroups,
  parseThemeGroups,
  removeThemeGroupJson,
  upsertThemeGroupJson,
  regions,
  semanticToken,
  setColor,
  serializeThemeGroups,
  splitOpacity,
  withOpacity,
} from "../../src/data/website-builder/theme-groups.ts";

// Accent colors as theme group files saved them before version 28.
const oldAccentNames = {
  accent1: "primary",
  accent1Text: "primaryText",
  accent1Border: "accentBorder",
  accent1Shadow: "buttonShadow",
  accent1Hover: "primaryHover",
  accent2: "secondary",
  accent2Text: "secondaryText",
  accent2Border: "secondaryBorder",
  accent2Shadow: "secondaryShadow",
  accent2Hover: "secondaryHover",
  accent2HoverText: "secondaryHoverText",
  accent3Hover: "learnMoreHover",
};

/**
 * A theme group file from an older version: the accents under their old
 * names (before 28), and one card text color for every card (before 29).
 */
function legacyJson(version, groups) {
  const old = structuredClone(groups);
  for (const saved of old) {
    const palettes = saved.colors
      ? [saved.colors]
      : Object.values(saved.themes ?? {}).filter(Boolean);
    for (const palette of palettes)
      for (const [region, colors] of Object.entries(palette)) {
        if (region === "global" || !colors) continue;
        if (version < 28) {
          for (const [now, before] of Object.entries(oldAccentNames))
            if (now in colors) colors[before] = colors[now];
          for (const { key } of accentColorRoles) delete colors[key];
        }
        if (version < 37)
          for (const key of Object.keys(colors))
            if (key.startsWith("subhead")) delete colors[key];
        if (version < 36)
          for (const key of Object.keys(colors))
            if (key.startsWith("eyebrow")) delete colors[key];
        if (version < 35)
          for (const key of Object.keys(colors))
            if (/^input(Hover|Active)/.test(key)) delete colors[key];
        if (version < 34)
          for (const key of Object.keys(colors))
            if (key.endsWith("ActiveBorder") && !key.startsWith("input"))
              delete colors[key];
        if (version < 33)
          for (const key of Object.keys(colors))
            if (key.startsWith("svgIcon2")) delete colors[key];
        if (version < 32)
          for (const { key } of cardInkColorRoles)
            if (/Code(Background)?$/.test(key)) delete colors[key];
        if (version < 31)
          for (const { key } of cardAccentColorRoles) delete colors[key];
        if (version < 30)
          for (const { key } of cardInkColorRoles)
            if (key.endsWith("PreBackground")) delete colors[key];
        if (version < 29) {
          if ("card1Text" in colors) colors.cardText = colors.card1Text;
          for (const { key } of cardInkColorRoles) delete colors[key];
        }
      }
  }
  return JSON.stringify({ version, groups: old });
}

const group = () => ({
  id: "coastal",
  name: "Coastal calm",
  themes: { light: createDefaultColors(), dark: createDefaultColors() },
  radii: { ...defaultRadii },
  sectionIds: {},
  widths: {},
  typography: {},
});

test("theme groups round-trip independent area palettes", () => {
  const saved = group();
  saved.themes.light.section3.background = "var(--color-magical-merlin-500)";
  saved.themes.dark.section3.background = "var(--color-dark-rift-900)";
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored, saved);
  assert.notEqual(
    restored.themes.light.section2.background,
    saved.themes.light.section3.background,
  );
  restored.themes.light.section3.text = "#abcdef";
  assert.notEqual(restored.themes.light.section2.text, "#abcdef");
  assert.notEqual(restored.themes.dark.section3.text, "#abcdef");
});

test("theme groups round-trip independent global corner radii", () => {
  const saved = group();
  saved.radii = {
    section: "3xl",
    card: "none",
    subsection: "sm",
    accent: "lg",
    cta: "3xl",
  };
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([saved])), [saved]);

  saved.radii.card = "1px; color: red";
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /Invalid card corner radius/,
  );
  delete saved.radii;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /Missing corner radii/,
  );
});

test("version 9 theme groups retain colors and get the original corner radii", () => {
  const saved = group();
  saved.themes.light.section1.border = "#123456";
  delete saved.radii;
  const [restored] = parseThemeGroups(legacyJson(9, [saved]));
  assert.deepEqual(restored.themes, saved.themes);
  assert.deepEqual(restored.radii, {
    section: "none",
    card: "xl",
    subsection: "xl",
    accent: "sm",
    cta: "sm",
  });
});

test("transparent selections and Tailwind colors round-trip in both themes", () => {
  const saved = group();
  saved.themes.light.page.background = "transparent";
  saved.themes.light.global.brandFirst = "transparent";
  saved.themes.light.section3.accent2Text = "transparent";
  saved.themes.dark.section3.card03Border = "transparent";
  saved.themes.dark.page.background = "var(--color-sky-500)";
  const json = serializeThemeGroups([saved]);
  assert.equal(JSON.parse(json).version, 39);
  assert.deepEqual(parseThemeGroups(json), [saved]);

  const old = group();
  old.themes.light.page.background = "var(--color-magical-merlin-500)";
  assert.deepEqual(parseThemeGroups(legacyJson(5, [old])), [old]);
});

test("imports reject incomplete palettes and unsafe CSS values", () => {
  const incomplete = group();
  delete incomplete.themes.light.footer;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([incomplete])),
    /footer/,
  );

  const invalid = group();
  invalid.themes.light.section1.background = "red;display:none";
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([invalid])),
    /Invalid background/,
  );
});

test("imports reject invalid envelopes, duplicate groups, and oversized lists", () => {
  for (const json of ["null", "[]", "{", '{"version":40,"groups":[]}']) {
    assert.throws(() => parseThemeGroups(json));
  }
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([group(), group()])),
    /unique/,
  );
  assert.throws(
    () =>
      parseThemeGroups(
        serializeThemeGroups([
          group(),
          { ...group(), id: "other", name: "COASTAL CALM" },
        ]),
      ),
    /unique/,
  );
  assert.throws(
    () =>
      parseThemeGroups(
        serializeThemeGroups(Array.from({ length: 101 }, group)),
      ),
    /100/,
  );
});

test("imports normalize names and hex colors and reject blank names", () => {
  const saved = group();
  saved.name = "  Summer  ";
  saved.themes.light.header.background = "#ABCDEF";
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.equal(restored.name, "Summer");
  assert.equal(restored.themes.light.header.background, "#abcdef");
  saved.name = "   ";
  assert.throws(() => parseThemeGroups(serializeThemeGroups([saved])), /name/);
});

test("legacy hex groups migrate without losing colors in either theme", () => {
  const colors = createDefaultColors();
  for (const palette of Object.values(colors)) {
    for (const role of Object.keys(palette)) palette[role] = "#ABCDEF";
    delete palette.shadow;
    delete palette.accent1Border;
    delete palette.accentFocus;
  }
  delete colors.global;
  delete colors.hero;
  const [restored] = parseThemeGroups(
    legacyJson(1, [{ id: "legacy", name: "Original", colors }]),
  );
  assert.equal(restored.themes.light.header.background, "#abcdef");
  assert.equal(restored.themes.dark.header.background, "#abcdef");
  assert.equal(restored.themes.light.header.accent1Border, "#abcdef");
  restored.themes.light.header.background = "#123456";
  assert.equal(restored.themes.dark.header.background, "#abcdef");
  assert.equal(restored.themes.light.hero.background, "theme");
  assert.equal(restored.themes.light.section1.card02, "#abcdef");
  assert.equal(restored.themes.light.section1.card03Border, "theme");
  assert.equal(JSON.parse(serializeThemeGroups([restored])).version, 39);
});

test("brand assignments are page-wide and round-trip independently by theme", () => {
  const saved = group();
  setColor(
    saved.themes.light,
    "header",
    "brandFirst",
    "var(--color-magical-merlin-500)",
  );
  setColor(saved.themes.light, "footer", "brandSecond", "#abcdef");
  setColor(
    saved.themes.dark,
    "page",
    "brandThird",
    "var(--color-cardamom-300)",
  );
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored, saved);
  assert.equal(
    getColor(restored.themes.light, "section6", "brandFirst"),
    "var(--color-magical-merlin-500)",
  );
  assert.equal(
    getColor(restored.themes.dark, "header", "brandThird"),
    "var(--color-cardamom-300)",
  );
  assert.equal(getColor(restored.themes.dark, "header", "brandFirst"), "theme");
  for (const [index, role] of [
    "brandFirst",
    "brandSecond",
    "brandThird",
    "brandFourth",
    "brandFifth",
    "brandSixth",
  ].entries()) {
    assert.equal(
      semanticToken("header", role),
      `brand-${String(index + 1).padStart(2, "0")}`,
    );
  }
  assert.equal(semanticToken("page", "ctaPrimary"), "cta-01");
  assert.equal(semanticToken("page", "ctaSecondary"), "cta-02");
});

test("version 2 groups retain area colors and adopt theme defaults for brand and CTA", () => {
  const saved = group();
  saved.themes.light.header.background = "#abcdef";
  delete saved.themes.light.global;
  delete saved.themes.dark.global;
  delete saved.themes.light.hero;
  delete saved.themes.dark.hero;
  const [restored] = parseThemeGroups(legacyJson(2, [saved]));
  assert.equal(restored.themes.light.header.background, "#abcdef");
  assert.equal(restored.themes.light.global.brandFirst, "theme");
  assert.equal(restored.themes.dark.global.brandSecond, "theme");
  assert.equal(restored.themes.dark.hero.text, "theme");
});

test("version 3 groups reject incomplete or invalid brand and CTA assignments", () => {
  const saved = group();
  saved.themes.light.global.brandFirst = "var(--unknown)";
  assert.throws(
    () => parseThemeGroups(legacyJson(3, [saved])),
    /Invalid brandFirst/,
  );
  delete saved.themes.light.global;
  assert.throws(
    () => parseThemeGroups(legacyJson(3, [saved])),
    /Missing brand/,
  );
});

test("semantic tokens map page, header, hero, footer, and numbered sections", () => {
  assert.equal(semanticToken("page", "background"), "canvas-page");
  assert.equal(semanticToken("header", "accent1"), "accent-header-01");
  assert.equal(semanticToken("header", "text"), "ink-header");
  for (let index = 1; index <= 6; index++) {
    const region = `section${index}`;
    const suffix = String(index).padStart(2, "0");
    assert.equal(semanticToken(region, "background"), `canvas-${suffix}`);
    assert.equal(semanticToken(region, "border"), `canvas-${suffix}-border`);
    assert.equal(semanticToken(region, "accent1"), `accent-${suffix}-01`);
    assert.equal(
      semanticToken(region, "accentFocus"),
      `accent-${suffix}-focus`,
    );
    assert.equal(semanticToken(region, "text"), `ink-${suffix}`);
    assert.equal(semanticToken(region, "h1"), `ink-${suffix}-h1`);
    assert.equal(semanticToken(region, "card"), `canvas-${suffix}-card-01`);
    assert.equal(
      semanticToken(region, "card02Border"),
      `canvas-${suffix}-card-02-border`,
    );
    assert.equal(
      semanticToken(region, "card03Shadow"),
      `canvas-${suffix}-card-03-shadow`,
    );
    assert.equal(
      defaultColorReference(region, "card02"),
      `var(--canvas-${suffix}-card-02,var(--canvas-${suffix}))`,
    );
    assert.equal(
      defaultColorReference(region, "card03Border"),
      `var(--canvas-${suffix}-card-03-border,var(--canvas-${suffix}-border))`,
    );
  }
  assert.equal(semanticToken("page", "h2"), "ink-page-second-header");
  assert.equal(defaultColorReference("footer", "text"), "var(--ink-footer)");
  assert.equal(semanticToken("hero", "background"), "canvas-hero");
  assert.equal(semanticToken("hero", "accent1"), "accent-hero-01");
  assert.equal(semanticToken("hero", "h1"), "ink-hero-h1");
  assert.equal(semanticToken("hero", "card"), "canvas-hero-card-01");
  assert.equal(
    defaultColorReference("hero", "card02Border"),
    "var(--canvas-hero-card-02-border,var(--canvas-hero-border))",
  );
  assert.equal(defaultColorReference("hero", "text"), "var(--ink-hero)");
});

test("hero assignments round-trip by theme and remain independent of page colors", () => {
  const saved = group();
  saved.themes.light.hero.background = "var(--color-magical-merlin-950)";
  saved.themes.dark.hero.text = "#abcdef";
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored, saved);
  assert.equal(restored.themes.light.page.background, "theme");
  assert.equal(restored.themes.dark.hero.background, "theme");
  delete saved.themes.light.hero;
  assert.throws(() => parseThemeGroups(serializeThemeGroups([saved])), /hero/);
  saved.themes.light.hero = {
    ...createDefaultColors().hero,
    text: "var(--unknown)",
  };
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /Invalid text color for hero/,
  );
});

test("version 3 groups keep their colors and adopt hero theme defaults", () => {
  const saved = group();
  saved.themes.light.page.background = "#abcdef";
  saved.themes.dark.global.brandFirst = "var(--color-cardamom-300)";
  delete saved.themes.light.hero;
  delete saved.themes.dark.hero;
  const [restored] = parseThemeGroups(legacyJson(3, [saved]));
  assert.equal(restored.themes.light.page.background, "#abcdef");
  assert.equal(
    restored.themes.dark.global.brandFirst,
    "var(--color-cardamom-300)",
  );
  assert.deepEqual(restored.themes.light.hero, createDefaultColors().hero);
  restored.themes.light.hero.background = "#123456";
  assert.equal(restored.themes.dark.hero.background, "theme");
});

test("palette imports reject unknown primitives, arbitrary variables, and missing themes", () => {
  for (const value of [
    "var(--color-not-a-palette-500)",
    "var(--canvas-page)",
    "var(--color-magical-merlin-500);display:none",
  ]) {
    const saved = group();
    saved.themes.light.page.background = value;
    assert.throws(
      () => parseThemeGroups(serializeThemeGroups([saved])),
      /Invalid background/,
    );
  }
  const saved = group();
  delete saved.themes.dark;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /theme palette/,
  );
});

test("editing areas expose only their own controls without losing card and brand editing", () => {
  assert.equal(isColorRoleVisible("section1", "background"), true);
  assert.equal(isColorRoleVisible("section1", "h1"), true);
  assert.equal(isColorRoleVisible("section1", "accent1"), true);
  assert.equal(isColorRoleVisible("section1", "brandFirst"), false);
  assert.equal(isColorRoleVisible("section1", "ctaPrimary"), false);
  assert.equal(isColorRoleVisible("section1", "card"), true);
  assert.equal(isColorRoleVisible("section6", "card03Shadow"), true);
  assert.equal(isColorRoleVisible("page", "card02"), true);
  assert.equal(isColorRoleVisible("hero", "cardBorder"), true);
  assert.equal(isColorRoleVisible("hero", "subsectionBorder"), true);
  assert.equal(isColorRoleVisible("header", "subsectionShadow"), false);
  assert.equal(isColorRoleVisible("section3", "card"), true);
  assert.equal(isColorRoleVisible("section4", "card2H2"), true);
  assert.equal(isColorRoleVisible("hero", "subsectionBlockquote"), true);
  assert.equal(isColorRoleVisible("footer", "card1Text"), false);
  assert.equal(isColorRoleVisible("page", "brandFirst"), true);
  // CTA colors are sitewide: edited in the Global area, in no group area.
  assert.equal(isColorRoleVisible("page", "ctaPrimary"), false);
  // Every area has all three accents, the header and footer included.
  assert.equal(isColorRoleVisible("header", "accent2"), true);
  assert.equal(isColorRoleVisible("footer", "accent3HoverBorder"), true);
});

test("three cards round-trip independent canvases, borders, and shadows", () => {
  const saved = group();
  saved.themes.light.section3.card = "#123456";
  saved.themes.light.section3.card02 = "#abcdef";
  saved.themes.light.section3.card02Border = "var(--color-magical-merlin-500)";
  saved.themes.light.page.card03Border = "#123456";
  saved.themes.dark.section3.card03Shadow = "var(--color-dark-rift-950)";
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored, saved);
  assert.equal(restored.themes.light.section2.card02, "theme");
  assert.equal(restored.themes.dark.section3.card02Border, "theme");
  assert.equal(semanticToken("page", "card"), "canvas-page-card-01");
  assert.equal(
    semanticToken("page", "card02Border"),
    "canvas-page-card-02-border",
  );
  assert.equal(
    semanticToken("page", "card03Shadow"),
    "canvas-page-card-03-shadow",
  );
  assert.equal(
    defaultColorReference("page", "card03"),
    "var(--canvas-page-card-03,var(--canvas-page))",
  );
  delete saved.themes.light.section3.card03Shadow;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /card03Shadow/,
  );
  saved.themes.light.section3.card03Shadow = "url(unsafe)";
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([saved])),
    /card03Shadow/,
  );
});

test("interactive colors round-trip independently for each area and theme", () => {
  const saved = group();
  saved.themes.light.header.buttonHoverBackground =
    "var(--color-magical-merlin-600)";
  saved.themes.light.hero.linkColor = "#abcdef";
  saved.themes.light.section3.visitedColor = "var(--color-yellow-mana-500)";
  saved.themes.dark.footer.iconFocus = "var(--color-dark-rift-300)";

  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored, saved);
  assert.equal(
    restored.themes.light.header.buttonHoverBackground,
    "var(--color-magical-merlin-600)",
  );
  assert.equal(restored.themes.light.hero.linkColor, "#abcdef");
  assert.equal(
    restored.themes.light.section3.visitedColor,
    "var(--color-yellow-mana-500)",
  );
  assert.equal(
    restored.themes.dark.footer.iconFocus,
    "var(--color-dark-rift-300)",
  );
  assert.equal(
    defaultColorReference("header", "buttonHoverBackground"),
    "var(--sample-accentFocus)",
  );
  assert.equal(semanticToken("section3", "h4"), "ink-03-h4");
  assert.equal(semanticToken("page", "h4"), null);
  assert.equal(defaultColorReference("page", "h4"), "var(--sample-h3)");
  assert.equal(
    defaultColorReference("footer", "visitedColor"),
    "var(--sample-text)",
  );
  for (const { key: region } of regions) {
    for (const { key } of interactiveColorRoles) {
      assert.equal(isColorRoleVisible(region, key), true);
    }
  }
});

test("version 6 groups adopt theme defaults for new interactive colors", () => {
  const saved = group();
  saved.themes.light.page.accent1 = "#123456";
  for (const theme of Object.values(saved.themes)) {
    for (const { key: region } of regions) {
      for (const { key } of interactiveColorRoles) {
        delete theme[region][key];
      }
    }
  }

  const [restored] = parseThemeGroups(legacyJson(6, [saved]));
  assert.equal(restored.themes.light.page.accent1, "#123456");
  assert.equal(restored.themes.light.page.buttonHoverBackground, "theme");
  assert.equal(restored.themes.dark.footer.visitedColor, "theme");
});

test("version 7 groups adopt theme defaults for H4 colors", () => {
  const saved = group();
  saved.themes.light.hero.h3 = "#123456";
  saved.themes.light.section3.h4 = "#abcdef";
  for (const theme of Object.values(saved.themes)) {
    for (const { key: region } of regions) delete theme[region].h4;
  }

  const [restored] = parseThemeGroups(legacyJson(7, [saved]));
  assert.equal(restored.themes.light.hero.h3, "#123456");
  assert.equal(restored.themes.light.section3.h4, "theme");
});

test("version 8 groups adopt theme defaults for component border and shadow colors", () => {
  const saved = group();
  saved.themes.light.section3.border = "#123456";
  saved.themes.light.section3.accent1Border = "#abcdef";
  for (const theme of Object.values(saved.themes)) {
    for (const { key: region } of regions) {
      for (const role of [
        "accent1Shadow",
        "iconBorder",
        "iconShadow",
        "subsectionBorder",
        "subsectionShadow",
      ]) {
        delete theme[region][role];
      }
    }
  }

  const [restored] = parseThemeGroups(legacyJson(8, [saved]));
  assert.equal(restored.themes.light.section3.border, "#123456");
  assert.equal(restored.themes.light.section3.accent1Border, "#abcdef");
  assert.equal(restored.themes.light.section3.accent1Shadow, "theme");
  assert.equal(restored.themes.dark.hero.iconBorder, "theme");
  assert.equal(restored.themes.light.section3.iconShadow, "theme");
  assert.equal(restored.themes.light.section3.subsectionBorder, "theme");
  assert.equal(restored.themes.dark.section6.subsectionShadow, "theme");
  assert.equal(
    defaultColorReference("section3", "subsectionBorder"),
    "var(--canvas-03-subsection-border,var(--canvas-03-card-03-border,var(--canvas-03-border)))",
  );
  assert.equal(
    defaultColorReference("section3", "iconBorder"),
    "var(--sample-accent1Border)",
  );
  assert.equal(
    defaultColorReference("section3", "accent1Shadow"),
    "var(--accent-03-01-shadow,var(--canvas-03-shadow))",
  );
  assert.equal(
    defaultColorReference("section3", "subsectionShadow"),
    "var(--canvas-03-subsection-shadow,var(--canvas-03-card-03-shadow,var(--canvas-03-shadow)))",
  );
});

test("older theme groups migrate shared card colors to three independent cards", () => {
  for (const version of [2, 3, 4]) {
    const saved = group();
    saved.themes.light.section3.card = "#ABCDEF";
    saved.themes.dark.section3.card = "var(--color-cardamom-300)";
    saved.themes.light.section3.card1Text = "#123456";
    for (const colors of Object.values(saved.themes)) {
      for (const [region, palette] of Object.entries(colors)) {
        if (region === "global") continue;
        for (const { key } of cardCanvasRoles) {
          if (key !== "card") delete palette[key];
        }
      }
      if (version < 3) delete colors.global;
      if (version < 4) delete colors.hero;
    }
    const [restored] = parseThemeGroups(legacyJson(version, [saved]));
    assert.equal(restored.themes.light.section3.card, "#abcdef");
    assert.equal(restored.themes.light.section3.card02, "#abcdef");
    assert.equal(restored.themes.light.section3.card03, "#abcdef");
    assert.equal(
      restored.themes.dark.section3.card02,
      "var(--color-cardamom-300)",
    );
    assert.equal(restored.themes.light.section3.card02Border, "theme");
    assert.equal(restored.themes.light.section3.card03Shadow, "theme");
    for (const target of ["card1", "card2", "card3", "subsection"])
      assert.equal(restored.themes.light.section3[`${target}Text`], "#123456");
    restored.themes.light.section3.card02 = "#000000";
    assert.equal(restored.themes.light.section3.card, "#abcdef");
    assert.equal(restored.themes.light.section3.card03, "#abcdef");
  }
});

test("theme groups round-trip section IDs and reject unsafe ones", () => {
  const saved = group();
  saved.sectionIds = { page: "landing", section1: "about", hero: "hero" };
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([saved])), [saved]);

  for (const [sectionIds, error] of [
    [{ section1: "has space" }, /Invalid section ID for section1/],
    [{ section1: "" }, /Invalid section ID for section1/],
    [{ section1: "x".repeat(121) }, /Invalid section ID for section1/],
    [{ header: "top" }, /Unknown section ID area "header"/],
    [{ section1: "about", section2: "about" }, /#about is used twice/],
  ]) {
    assert.throws(
      () => parseThemeGroups(serializeThemeGroups([{ ...saved, sectionIds }])),
      error,
    );
  }
  const { sectionIds: _omitted, ...missing } = saved;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([missing])),
    /Missing section IDs/,
  );
});

test("version 10 theme groups load with default section IDs", () => {
  const { sectionIds: _omitted, ...saved } = group();
  const [restored] = parseThemeGroups(legacyJson(10, [saved]));
  assert.deepEqual(restored.sectionIds, {});
  assert.deepEqual(restored.radii, saved.radii);
});

test("version 12 groups keep their contrast band and get the default band text", () => {
  const saved = group();
  saved.themes.light.global.contrastCanvas = "var(--color-sky-900)";
  delete saved.themes.light.global.contrastText;
  delete saved.themes.dark.global.contrastText;
  const [restored] = parseThemeGroups(legacyJson(12, [saved]));
  assert.equal(
    restored.themes.light.global.contrastCanvas,
    "var(--color-sky-900)",
  );
  assert.equal(restored.themes.light.global.contrastText, "theme");
  assert.equal(restored.themes.dark.global.contrastText, "theme");

  const edited = group();
  edited.themes.dark.global.contrastText = "var(--color-sky-50)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("version 13 groups get theme defaults for text formatting colors", () => {
  const saved = group();
  saved.themes.light.section2.text = "#123456";
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      for (const role of [
        "strong",
        "em",
        "code",
        "codeBackground",
        "pre",
        "preBackground",
      ])
        delete saved.themes[theme][region]?.[role];
  const [restored] = parseThemeGroups(legacyJson(13, [saved]));
  assert.equal(restored.themes.light.section2.text, "#123456");
  assert.equal(restored.themes.light.section2.strong, "theme");
  assert.equal(restored.themes.dark.hero.preBackground, "theme");

  const edited = group();
  edited.themes.light.hero.code = "var(--color-sky-700)";
  edited.themes.dark.section4.preBackground = "transparent";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("text formatting colors map to their own variables in each area", () => {
  assert.equal(semanticToken("section1", "strong"), "ink-01-strong");
  assert.equal(semanticToken("hero", "codeBackground"), "canvas-hero-code");
  assert.equal(semanticToken("page", "pre"), "ink-page-pre");
  assert.equal(semanticToken("header", "em"), null);
  assert.ok(isColorRoleVisible("section3", "preBackground"));
  assert.ok(!isColorRoleVisible("footer", "strong"));
});

test("version 14 groups get theme defaults for form, quote, list, and selection colors", () => {
  const roles = [
    "label",
    "inputText",
    "inputBackground",
    "inputBorder",
    "inputPlaceholder",
    "inputFocus",
    "blockquote",
    "blockquoteBorder",
    "divider",
    "listMarker",
    "selectionBackground",
    "selectionText",
  ];
  const saved = group();
  saved.themes.light.section1.strong = "#123456";
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      for (const role of roles) delete saved.themes[theme][region]?.[role];
  const [restored] = parseThemeGroups(legacyJson(14, [saved]));
  assert.equal(restored.themes.light.section1.strong, "#123456");
  for (const role of roles)
    assert.equal(restored.themes.dark.hero[role], "theme", role);

  const edited = group();
  edited.themes.light.section5.inputBorder = "var(--color-sky-400)";
  edited.themes.dark.page.selectionBackground = "var(--color-yellow-200)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("form and content colors fall back to the colors components used before", () => {
  assert.equal(
    semanticToken("section1", "inputBorder"),
    "canvas-01-input-border",
  );
  assert.equal(semanticToken("hero", "label"), "ink-hero-label");
  assert.equal(semanticToken("footer", "divider"), null);
  assert.equal(
    defaultColorReference("section1", "inputPlaceholder"),
    "var(--ink-01-placeholder,var(--ink-01-muted))",
  );
  assert.equal(
    defaultColorReference("section3", "divider"),
    "var(--canvas-03-divider,var(--canvas-03-border))",
  );
  assert.equal(
    defaultColorReference("hero", "listMarker"),
    "var(--ink-hero-marker,currentColor)",
  );
  assert.ok(isColorRoleVisible("page", "selectionText"));
  // The header and footer style their form fields too.
  assert.ok(isColorRoleVisible("header", "inputFocus"));
  assert.equal(semanticToken("header", "label"), "ink-header-label");
  assert.equal(
    defaultColorReference("header", "inputPlaceholder"),
    "var(--ink-header-placeholder,var(--ink-header))",
  );
  assert.ok(isColorRoleVisible("footer", "inputFocus"));
  assert.equal(
    semanticToken("footer", "inputBorder"),
    "canvas-footer-input-border",
  );
});

test("groups saved before version 24 drop their CTA colors, which are sitewide now", () => {
  for (const version of [15, 22, 23]) {
    const saved = group();
    saved.themes.light.global.ctaPrimary = "var(--color-orange-500)";
    saved.themes.dark.global.ctaTertiaryHover = "#ffffff";
    const [restored] = parseThemeGroups(legacyJson(version, [saved]));
    assert.equal(restored.themes.light.global.ctaPrimary, undefined);
    assert.equal(restored.themes.dark.global.ctaTertiaryHover, undefined);
    assert.ok(!JSON.stringify(restored.themes).includes("cta"));
  }
  assert.equal(
    semanticToken("page", "ctaPrimaryHoverText"),
    "cta-01-hover-text",
  );
  assert.equal(semanticToken("hero", "ctaTertiary"), "cta-03");
  for (const region of ["page", "hero", "section1", "footer"])
    assert.ok(!isColorRoleVisible(region, "ctaSecondaryBorder"));
});

test("theme groups round-trip typography per area and reject invalid rules", () => {
  const saved = group();
  saved.typography = {
    hero: { h1: { "font-size": "3rem", "font-weight": "700" } },
    section2: { p: { "line-height": "1.75" } },
    header: { a: { "font-weight": "600" } },
    footer: { p: { "font-size": "0.875rem" } },
  };
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([saved])), [saved]);

  for (const [typography, error] of [
    [{ sidebar: {} }, /Unknown typography area "sidebar"/],
    [{ hero: { marquee: {} } }, /Invalid hero typography.*element: marquee/],
    [
      { hero: { h1: { "font-size": "huge" } } },
      /Invalid hero typography.*font size/,
    ],
    [
      { hero: { h1: { "font-size": "1rem; color: red" } } },
      /Invalid hero typography/,
    ],
  ])
    assert.throws(
      () => parseThemeGroups(serializeThemeGroups([{ ...saved, typography }])),
      error,
    );
  const { typography: _omitted, ...missing } = saved;
  assert.throws(
    () => parseThemeGroups(serializeThemeGroups([missing])),
    /Missing typography/,
  );
});

test("version 16 groups load with no group typography", () => {
  const { typography: _omitted, ...saved } = group();
  saved.themes.light.hero.background = "#123456";
  const [restored] = parseThemeGroups(legacyJson(16, [saved]));
  assert.deepEqual(restored.typography, {});
  assert.equal(restored.themes.light.hero.background, "#123456");
});

test("project theme groups merge into a browser's groups without duplicates", () => {
  const browser = [group()];
  const sameId = { ...group(), name: "Renamed elsewhere" };
  const sameName = { ...group(), id: "other-id", name: "COASTAL CALM" };
  const fresh = { ...group(), id: "sample", name: "sample" };
  const merged = mergeThemeGroups(browser, [sameId, sameName, fresh]);
  assert.deepEqual(
    merged.map(({ name }) => name),
    ["Coastal calm", "sample"],
  );
  assert.equal(merged[0], browser[0]);
});

test("theme-groups.json gains, replaces, and loses groups", () => {
  const first = upsertThemeGroupJson("", group());
  assert.equal(JSON.parse(first).version, 39);
  const changed = group();
  changed.themes.light.hero.background = "#123456";
  const second = upsertThemeGroupJson(
    upsertThemeGroupJson(first, { ...group(), id: "sample", name: "sample" }),
    changed,
  );
  const saved = parseThemeGroups(second);
  assert.deepEqual(
    saved.map(({ name }) => name),
    ["sample", "Coastal calm"],
  );
  assert.equal(saved[1].themes.light.hero.background, "#123456");
  assert.deepEqual(
    parseThemeGroups(removeThemeGroupJson(second, "sample")).map(
      ({ name }) => name,
    ),
    ["Coastal calm"],
  );
});

test("version 17 groups get default Accent 2 shadow and hover colors", () => {
  const saved = group();
  saved.themes.light.section1.accent2 = "#123456";
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      for (const role of ["accent2Shadow", "accent2Hover", "accent2HoverText"])
        delete saved.themes[theme][region]?.[role];
  const [restored] = parseThemeGroups(legacyJson(17, [saved]));
  assert.equal(restored.themes.light.section1.accent2, "#123456");
  assert.equal(restored.themes.light.section1.accent2Hover, "theme");
  assert.equal(restored.themes.dark.footer.accent2Shadow, "theme");
});

test("version 18 groups get a subsection background that matches card 03", () => {
  const saved = group();
  saved.themes.light.section3.card03 = "var(--color-sky-100)";
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      delete saved.themes[theme][region]?.subsection;
  const [restored] = parseThemeGroups(legacyJson(18, [saved]));
  assert.equal(restored.themes.light.section3.card03, "var(--color-sky-100)");
  assert.equal(restored.themes.light.section3.subsection, "theme");
  assert.equal(
    defaultColorReference("section3", "subsection"),
    "var(--canvas-03-subsection,var(--canvas-03-card-03,var(--canvas-03)))",
  );
  assert.ok(isColorRoleVisible("hero", "subsection"));
  assert.ok(!isColorRoleVisible("footer", "subsection"));

  const edited = group();
  edited.themes.dark.section1.subsection = "var(--color-slate-800)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("version 19 groups get a default Accent 2 border", () => {
  const saved = group();
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      delete saved.themes[theme][region]?.accent2Border;
  const [restored] = parseThemeGroups(legacyJson(19, [saved]));
  assert.equal(restored.themes.light.hero.accent2Border, "theme");
});

test("version 20 groups get default Accent 1 and 3 hover colors", () => {
  const saved = group();
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      for (const role of ["accent1Hover", "accent3Hover"])
        delete saved.themes[theme][region]?.[role];
  const [restored] = parseThemeGroups(legacyJson(20, [saved]));
  assert.equal(restored.themes.light.hero.accent1Hover, "theme");
  assert.equal(restored.themes.dark.section2.accent3Hover, "theme");
});

test("every area has three accents of eight colors, each with its own token", () => {
  assert.equal(accentColorRoles.length, 24);
  for (const { key: region } of regions)
    for (const { key } of accentColorRoles)
      assert.ok(isColorRoleVisible(region, key), `${key} in ${region}`);
  assert.equal(semanticToken("section2", "accent1"), "accent-02-01");
  assert.equal(
    semanticToken("hero", "accent2HoverBorder"),
    "accent-hero-02-hover-border",
  );
  assert.equal(
    semanticToken("header", "accent3Shadow"),
    "accent-header-03-shadow",
  );
  assert.equal(
    semanticToken("footer", "accent1HoverText"),
    "accent-footer-01-hover-text",
  );
  // Hover / focus colors use the accent's own; Accent 2 and 3 use Accent 1's
  // border and shadow; Accent 2 is the area's background and text, and
  // Accent 3 a text link in the focus color.
  const fallback = (role) => defaultColorReference("section1", role);
  assert.equal(fallback("accent1"), "var(--accent-01-01)");
  assert.equal(
    fallback("accent1Hover"),
    "var(--accent-01-01-hover,var(--accent-01-01))",
  );
  assert.equal(
    fallback("accent1HoverBorder"),
    "var(--accent-01-01-hover-border,var(--accent-01-01-border))",
  );
  assert.equal(fallback("accent2"), "var(--accent-01-02,var(--canvas-01))");
  assert.equal(
    fallback("accent2Text"),
    "var(--accent-01-02-text,var(--ink-01))",
  );
  assert.equal(
    fallback("accent2Border"),
    "var(--accent-01-02-border,var(--accent-01-01-border))",
  );
  assert.equal(fallback("accent3"), "var(--accent-01-03,transparent)");
  assert.equal(
    fallback("accent3Text"),
    "var(--accent-01-03-text,var(--accent-01-focus))",
  );
  assert.equal(
    fallback("accent3Shadow"),
    "var(--accent-01-03-shadow,var(--accent-01-01-shadow,var(--canvas-01-shadow)))",
  );
  const edited = group();
  edited.themes.light.hero.accent3HoverText = "var(--color-sky-600)";
  edited.themes.dark.header.accent2HoverBorder = "#abcdef";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("groups saved before version 28 keep their accent colors under the new names", () => {
  const saved = group();
  const area = saved.themes.light.section2;
  Object.assign(area, {
    accent1: "var(--color-sky-500)",
    accent1Text: "#111111",
    accent1Border: "#222222",
    accent1Shadow: "#333333",
    accent1Hover: "#444444",
    accent2: "#555555",
    accent2Text: "#666666",
    accent2Border: "#777777",
    accent2Shadow: "#888888",
    accent2Hover: "#999999",
    accent2HoverText: "#aaaaaa",
    accent3Hover: "transparent",
  });
  const json = legacyJson(27, [saved]);
  assert.match(json, /"primary":"var\(--color-sky-500\)"/);
  assert.doesNotMatch(json, /accent1/);
  const [restored] = parseThemeGroups(json);
  assert.deepEqual(restored.themes, saved.themes);
  // Colors that had no older equivalent start on the theme default.
  assert.equal(restored.themes.light.section2.accent3HoverBorder, "theme");
  assert.equal(restored.themes.light.section2.accent1HoverText, "theme");
});

test("version 21 groups get default SVG fills for every area", () => {
  const saved = group();
  for (const theme of ["light", "dark"])
    for (const region of Object.keys(saved.themes[theme]))
      for (const role of ["svgFill1", "svgFill2", "svgFill3"])
        delete saved.themes[theme][region]?.[role];
  const [restored] = parseThemeGroups(legacyJson(21, [saved]));
  assert.equal(restored.themes.light.header.svgFill1, "theme");
  assert.equal(restored.themes.dark.footer.svgFill3, "theme");
  assert.equal(semanticToken("page", "svgFill1"), "ink-page-svg-01");
  assert.equal(semanticToken("header", "svgFill2"), "ink-header-svg-02");
  assert.equal(semanticToken("section1", "svgFill3"), "ink-01-svg-03");
  assert.equal(
    defaultColorReference("footer", "svgFill2"),
    "var(--ink-footer-svg-02,var(--canvas-footer))",
  );
  for (const { key } of regions)
    assert.ok(isColorRoleVisible(key, "svgFill1"), `svgFill1 in ${key}`);
  const edited = group();
  edited.themes.light.hero.svgFill2 = "var(--color-sky-500)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("content widths round-trip by area, and older groups have none", () => {
  const saved = { ...group(), widths: { page: "90rem", hero: "100%" } };
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.deepEqual(restored.widths, { page: "90rem", hero: "100%" });
  const older = JSON.parse(legacyJson(24, [group()]));
  delete older.groups[0].widths;
  assert.deepEqual(parseThemeGroups(JSON.stringify(older))[0].widths, {});
  for (const widths of [
    { header: "80rem" },
    { hero: "80vw" },
    { hero: "1rem;x" },
  ])
    assert.throws(() =>
      parseThemeGroups(serializeThemeGroups([{ ...group(), widths }])),
    );
});

test("accent and CTA corner radii round-trip, and older groups get the defaults", () => {
  const saved = {
    ...group(),
    radii: { ...group().radii, accent: "2xl", cta: "none" },
  };
  const [restored] = parseThemeGroups(serializeThemeGroups([saved]));
  assert.equal(restored.radii.accent, "2xl");
  assert.equal(restored.radii.cta, "none");
  const older = JSON.parse(legacyJson(25, [group()]));
  delete older.groups[0].radii.accent;
  delete older.groups[0].radii.cta;
  const [migrated] = parseThemeGroups(JSON.stringify(older));
  assert.equal(migrated.radii.accent, "sm");
  assert.equal(migrated.radii.cta, "sm");
  const missing = JSON.parse(serializeThemeGroups([group()]));
  delete missing.groups[0].radii.cta;
  assert.throws(
    () => parseThemeGroups(JSON.stringify(missing)),
    /cta corner radius/,
  );
});

test("SVG types have six colors each for every area", async () => {
  const {
    svgTypeColorRoles,
    semanticToken,
    defaultColorReference,
    isColorRoleVisible,
  } = await import("../../src/data/website-builder/theme-groups.ts");
  assert.equal(svgTypeColorRoles.length, 30);
  assert.equal(
    semanticToken("hero", "navSvgFillHover"),
    "ink-hero-nav-svg-fill-hover",
  );
  assert.equal(semanticToken("section1", "svgIconStroke"), "ink-01-svg-stroke");
  assert.equal(
    semanticToken("page", "anchorSvgStrokeActive"),
    "ink-page-anchor-svg-stroke-active",
  );
  assert.equal(
    semanticToken("header", "navSvgFill"),
    "ink-header-nav-svg-fill",
  );
  assert.ok(isColorRoleVisible("header", "svgIcon2StrokeHover"));
  assert.equal(
    semanticToken("section2", "svgIcon2FillActive"),
    "ink-02-svg-2-fill-active",
  );
  assert.ok(isColorRoleVisible("footer", "buttonSvgFill"));
  assert.equal(semanticToken("footer", "svgIconFill"), "ink-footer-svg-fill");
  assert.ok(isColorRoleVisible("section4", "buttonSvgFill"));
  // Active falls back to hover, hover to the base color, the base to the text.
  assert.equal(
    defaultColorReference("hero", "buttonSvgFillActive"),
    "var(--ink-hero-button-svg-fill-active,var(--ink-hero-button-svg-fill-hover,var(--ink-hero-button-svg-fill,currentColor)))",
  );
  // Groups saved before version 27 get theme defaults for them.
  const older = JSON.parse(legacyJson(26, [group()]));
  for (const theme of ["light", "dark"])
    for (const colors of Object.values(older.groups[0].themes[theme]))
      for (const { key } of svgTypeColorRoles) delete colors[key];
  const [restored] = parseThemeGroups(JSON.stringify(older));
  assert.equal(restored.themes.light.hero.navSvgFill, "theme");
});

test("each card and the subsection style their own text", async () => {
  const { cardInkVariable } =
    await import("../../src/data/website-builder/theme-groups.ts");
  assert.equal(cardInkColorRoles.length, 48);
  assert.equal(semanticToken("section3", "card2H2"), "ink-03-card-02-h2");
  assert.equal(
    semanticToken("page", "subsectionMuted"),
    "ink-page-subsection-muted",
  );
  assert.equal(semanticToken("hero", "card1Text"), "ink-hero-card-01");
  assert.equal(semanticToken("header", "card1Text"), null);
  assert.equal(cardInkVariable("card3Blockquote"), "ink-card-03-blockquote");
  // Until chosen, card text is the area's; quotes then use the card's muted.
  assert.equal(
    defaultColorReference("section2", "card1H3"),
    "var(--ink-02-card-01-h3,var(--ink-02-h3))",
  );
  assert.equal(
    defaultColorReference("section2", "subsectionBlockquote"),
    "var(--ink-02-subsection-blockquote,var(--ink-02-blockquote,var(--ink-02-subsection-muted,var(--ink-02-muted))))",
  );
  const edited = group();
  edited.themes.light.section1.card2Strong = "var(--color-sky-600)";
  edited.themes.dark.hero.subsectionPre = "#abcdef";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
  // Before version 29 one color styled the text of every card.
  const older = group();
  older.themes.light.page.card1Text = "var(--color-sky-700)";
  const [restored] = parseThemeGroups(legacyJson(28, [older]));
  for (const target of ["card1", "card2", "card3", "subsection"])
    assert.equal(
      restored.themes.light.page[`${target}Text`],
      "var(--color-sky-700)",
    );
  assert.equal(restored.themes.light.page.card2H2, "theme");
});

test("each card and the subsection have their own code block background", () => {
  assert.equal(
    semanticToken("section3", "card2PreBackground"),
    "canvas-03-card-02-pre",
  );
  assert.equal(
    defaultColorReference("page", "subsectionPreBackground"),
    "var(--canvas-page-subsection-pre,var(--canvas-page-pre))",
  );
  // Groups saved before version 30 start on the theme default.
  const older = group();
  older.themes.light.section1.card1PreBackground = "#123456";
  const [restored] = parseThemeGroups(legacyJson(29, [older]));
  assert.equal(restored.themes.light.section1.card1PreBackground, "theme");
  const edited = group();
  edited.themes.dark.section4.card3PreBackground = "var(--color-slate-900)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("each card and the subsection have their own inline code colors", () => {
  assert.equal(semanticToken("section3", "card2Code"), "ink-03-card-02-code");
  assert.equal(
    defaultColorReference("page", "subsectionCode"),
    "var(--ink-page-subsection-code,var(--ink-page-code))",
  );
  assert.equal(
    semanticToken("section3", "card2CodeBackground"),
    "canvas-03-card-02-code",
  );
  assert.equal(
    defaultColorReference("page", "subsectionCodeBackground"),
    "var(--canvas-page-subsection-code,var(--canvas-page-code))",
  );
  // Groups saved before version 32 start on the theme default.
  const older = group();
  older.themes.light.section1.card1CodeBackground = "#123456";
  older.themes.light.section1.card1Code = "#654321";
  const [restored] = parseThemeGroups(legacyJson(31, [older]));
  assert.equal(restored.themes.light.section1.card1CodeBackground, "theme");
  assert.equal(restored.themes.light.section1.card1Code, "theme");
  const edited = group();
  edited.themes.dark.section4.card3CodeBackground = "var(--color-slate-900)";
  edited.themes.dark.section4.card3Code = "var(--color-amber-300)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("card and subsection typography round-trips with the group", () => {
  const saved = group();
  saved.typography = {
    hero: { h1: { "font-size": "3rem" } },
    "hero/card1": { h2: { "font-family": "var(--font-serif)" } },
    "page/subsection": { p: { "font-size": "1rem" } },
  };
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([saved])), [saved]);
  for (const key of ["header/card1", "hero/card4", "hero/card1/x"]) {
    const bad = group();
    bad.typography = { [key]: { h2: { "font-size": "1rem" } } };
    assert.throws(
      () => parseThemeGroups(serializeThemeGroups([bad])),
      /Unknown typography area/,
    );
  }
});

test("each card and the subsection have their own Accent 1 and Accent 2", async () => {
  const { cardAccentVariable } =
    await import("../../src/data/website-builder/theme-groups.ts");
  // Four targets, two accents, seven colors.
  assert.equal(cardAccentColorRoles.length, 64);
  assert.equal(
    semanticToken("hero", "card1Accent2HoverBorder"),
    "accent-hero-card-01-02-hover-border",
  );
  assert.equal(
    semanticToken("section3", "subsectionAccent1"),
    "accent-03-subsection-01",
  );
  assert.equal(semanticToken("footer", "card1Accent1"), null);
  assert.equal(isColorRoleVisible("header", "card2Accent1"), false);
  assert.equal(isColorRoleVisible("section2", "card2Accent1"), true);
  assert.equal(
    cardAccentVariable("card3Accent2Shadow"),
    "accent-card-03-02-shadow",
  );
  // Until chosen, a card's accent is the area's; then it falls back as the
  // area's does, to the card's own colors (Accent 2 text is the card text).
  assert.equal(
    defaultColorReference("section1", "card1Accent1"),
    "var(--accent-01-card-01-01,var(--accent-01-01))",
  );
  assert.equal(
    defaultColorReference("section1", "card2Accent2Text"),
    "var(--accent-01-card-02-02-text,var(--accent-01-02-text,var(--ink-01-card-02,var(--ink-01))))",
  );
  assert.equal(
    defaultColorReference("page", "subsectionAccent1Hover"),
    "var(--accent-page-subsection-01-hover,var(--accent-page-01-hover,var(--accent-page-subsection-01,var(--accent-page-01))))",
  );
  const edited = group();
  edited.themes.light.hero.card2Accent1 = "var(--color-sky-600)";
  edited.themes.dark.section5.subsectionAccent2HoverText = "#abcdef";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
  // Groups saved before version 31 start on the theme default.
  const older = group();
  older.themes.light.page.card1Accent1 = "#123456";
  const [restored] = parseThemeGroups(legacyJson(30, [older]));
  assert.equal(restored.themes.light.page.card1Accent1, "theme");
});

test("SVG icon 2 starts on the theme default in groups saved before version 33", () => {
  const older = group();
  older.themes.light.section1.svgIcon2Fill = "#123456";
  const [restored] = parseThemeGroups(legacyJson(32, [older]));
  assert.equal(restored.themes.light.section1.svgIcon2Fill, "theme");
  const edited = group();
  edited.themes.dark.header.svgIcon2Stroke = "var(--color-amber-300)";
  edited.themes.light.header.inputBorder = "var(--color-slate-400)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("each accent has an active border, which starts as its hover / focus border", () => {
  assert.equal(
    semanticToken("header", "accent2ActiveBorder"),
    "accent-header-02-active-border",
  );
  assert.equal(
    defaultColorReference("section1", "accent3ActiveBorder"),
    "var(--accent-01-03-active-border,var(--accent-01-03-hover-border,var(--accent-01-03-border,var(--accent-01-01-border))))",
  );
  assert.equal(
    semanticToken("hero", "card2Accent1ActiveBorder"),
    "accent-hero-card-02-01-active-border",
  );
  // Groups saved before version 34 start on the theme default.
  const older = group();
  older.themes.light.header.accent2ActiveBorder = "#123456";
  older.themes.dark.page.card1Accent2ActiveBorder = "#654321";
  const [restored] = parseThemeGroups(legacyJson(33, [older]));
  assert.equal(restored.themes.light.header.accent2ActiveBorder, "theme");
  assert.equal(restored.themes.dark.page.card1Accent2ActiveBorder, "theme");
  const edited = group();
  edited.themes.light.header.accent3ActiveBorder = "var(--color-amber-500)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("each field has hover and active colors that fall back to its own", () => {
  assert.equal(
    semanticToken("hero", "inputHoverBackground"),
    "canvas-hero-input-hover",
  );
  assert.equal(
    semanticToken("header", "inputActiveBorder"),
    "canvas-header-input-active-border",
  );
  assert.equal(
    defaultColorReference("section1", "inputHoverBorder"),
    defaultColorReference("section1", "inputBorder").replace(
      /^/,
      "var(--canvas-01-input-hover-border,",
    ) + ")",
  );
  assert.match(
    defaultColorReference("section1", "inputActiveBorder"),
    /^var\(--canvas-01-input-active-border,var\(--accent-01-input-focus,/,
  );
  // Groups saved before version 35 start on the theme default.
  const older = group();
  older.themes.light.hero.inputHoverText = "#123456";
  older.themes.dark.header.inputActiveBackground = "#654321";
  const [restored] = parseThemeGroups(legacyJson(34, [older]));
  assert.equal(restored.themes.light.hero.inputHoverText, "theme");
  assert.equal(restored.themes.dark.header.inputActiveBackground, "theme");
  const edited = group();
  edited.themes.light.hero.inputActiveText = "var(--color-amber-500)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("each area has three eyebrow styles that fall back to its text colors", () => {
  assert.equal(semanticToken("hero", "eyebrow1Text"), "ink-hero-eyebrow-1");
  assert.equal(
    semanticToken("section3", "eyebrow2Background"),
    "canvas-03-eyebrow-2",
  );
  assert.equal(
    semanticToken("page", "eyebrow3Border"),
    "canvas-page-eyebrow-3-border",
  );
  assert.equal(semanticToken("header", "eyebrow1Text"), null);
  assert.equal(
    defaultColorReference("section1", "eyebrow1Text"),
    `var(--ink-01-eyebrow-1,${defaultColorReference("section1", "highlight")})`,
  );
  assert.equal(
    defaultColorReference("hero", "eyebrow2Background"),
    "var(--canvas-hero-eyebrow-2,transparent)",
  );
  // Groups saved before version 36 start on the theme default.
  const older = group();
  older.themes.light.hero.eyebrow1Text = "#123456";
  const [restored] = parseThemeGroups(legacyJson(35, [older]));
  assert.equal(restored.themes.light.hero.eyebrow1Text, "theme");
  const edited = group();
  edited.themes.dark.section2.eyebrow3Background = "var(--color-amber-500)";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
});

test("each area has a subhead style that falls back to its muted text", () => {
  assert.equal(semanticToken("hero", "subheadText"), "ink-hero-subhead");
  assert.equal(
    semanticToken("section3", "subheadBorder"),
    "canvas-03-subhead-border",
  );
  assert.equal(semanticToken("header", "subheadText"), null);
  assert.equal(
    defaultColorReference("section1", "subheadText"),
    `var(--ink-01-subhead,${defaultColorReference("section1", "muted")})`,
  );
  // Groups saved before version 37 start on the theme default.
  const older = group();
  older.themes.light.hero.subheadText = "#123456";
  const [restored] = parseThemeGroups(legacyJson(36, [older]));
  assert.equal(restored.themes.light.hero.subheadText, "theme");
  // Version 37 called it the slogan; its colors and typography carry over.
  const renamed = group();
  renamed.themes.light.hero.subheadText = "#123456";
  renamed.typography = { hero: { subhead: { "font-size": "1.5rem" } } };
  const version37 = JSON.parse(
    serializeThemeGroups([renamed]).replaceAll('"subhead', '"slogan'),
  );
  version37.version = 37;
  assert.deepEqual(parseThemeGroups(JSON.stringify(version37)), [renamed]);
  // Its colors and typography are saved with the group and written as CSS.
  const edited = group();
  edited.themes.light.hero.subheadText = "#123456";
  edited.typography = { hero: { subhead: { "font-size": "1.5rem" } } };
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
  const css = generateGroupCss(edited);
  assert.match(css, /--ink-01-subhead: #123456;/);
  assert.match(css, /-hero \.subhead \{\s*font-size: 1\.5rem;/);
});

test("cards and subsections have hover and active backgrounds in every area", () => {
  assert.equal(semanticToken("hero", "cardHover"), "canvas-hero-card-01-hover");
  assert.equal(
    semanticToken("section3", "subsectionActive"),
    "canvas-03-subsection-active",
  );
  // Active falls back to hover, and hover to the card's background.
  assert.equal(
    defaultColorReference("section2", "card02Active"),
    "var(--canvas-02-card-02-active,var(--canvas-02-card-02-hover,var(--canvas-02-card-02,var(--canvas-02))))",
  );
  assert.equal(
    defaultColorReference("hero", "subsectionActive"),
    `var(--canvas-hero-subsection-active,var(--canvas-hero-subsection-hover,${defaultColorReference("hero", "subsection")}))`,
  );
  // Groups saved before version 39 start on the theme default.
  const older = group();
  older.themes.light.hero.cardHover = "#123456";
  const [restored] = parseThemeGroups(legacyJson(38, [older]));
  assert.equal(restored.themes.light.hero.cardHover, "theme");
  const edited = group();
  edited.themes.light.section2.cardHover = "#123456";
  edited.themes.dark.section2.subsectionActive = "#654321";
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
  const css = generateGroupCss(edited);
  assert.match(css, /--canvas-01-card-01-hover: #123456;/);
  assert.match(css, /--canvas-01-subsection-active: #654321;/);
});

test("background colors can be saved at less than full opacity", () => {
  const faded = withOpacity("var(--color-sky-500)", 80);
  assert.equal(
    faded,
    "color-mix(in srgb, var(--color-sky-500) 80%, transparent)",
  );
  assert.deepEqual(splitOpacity(faded), {
    base: "var(--color-sky-500)",
    opacity: 80,
  });
  assert.equal(
    withOpacity("#ABCDEF", 35.4),
    "color-mix(in srgb, #abcdef 35%, transparent)",
  );
  // A new opacity replaces the old one; 100% is the color itself.
  assert.equal(withOpacity(faded, 100), "var(--color-sky-500)");
  assert.equal(
    withOpacity(faded, 0),
    "color-mix(in srgb, var(--color-sky-500) 0%, transparent)",
  );
  // Theme default and transparent have no color to fade.
  assert.equal(withOpacity("theme", 50), "theme");
  assert.equal(withOpacity("transparent", 50), "transparent");
  assert.deepEqual(splitOpacity("theme"), { base: "theme", opacity: 100 });
  // Only these exact forms are colors.
  assert.ok(isColorValue(faded));
  for (const value of [
    "color-mix(in srgb, var(--color-sky-500) 100%, transparent)",
    "color-mix(in srgb, var(--color-not-a-color-500) 50%, transparent)",
    "color-mix(in srgb, red 50%, transparent)",
    "color-mix(in srgb, #abcdef 50%, white)",
    "color-mix(in srgb, #abcdef 50%, transparent); color: red",
  ])
    assert.ok(!isColorValue(value), value);
  // Backgrounds have an opacity; text and borders do not.
  for (const role of [
    "background",
    "card",
    "cardHover",
    "subsection",
    "eyebrow1Background",
    "inputBackground",
  ])
    assert.ok(isBackgroundRole(role), role);
  for (const role of ["text", "border", "cardBorder", "h1"])
    assert.ok(!isBackgroundRole(role), role);
  // It is saved with the group and written to groups.css as is.
  const edited = group();
  edited.themes.light.section2.card = faded;
  edited.themes.dark.hero.background = withOpacity("#123456", 50);
  assert.deepEqual(parseThemeGroups(serializeThemeGroups([edited])), [edited]);
  assert.match(
    generateGroupCss(edited),
    /--canvas-01-card-01: color-mix\(in srgb, var\(--color-sky-500\) 80%, transparent\);/,
  );
});
