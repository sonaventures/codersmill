// The CodersMill site: its name, host, navigation, and page descriptions,
// shared by the layout, header, footer, and pages.
export const siteName = "CodersMill";

// The company that hosts CodersMill, at codersmill.com (also the `site` in
// astro.config.mjs).
export const host = {
  name: "Coders Mill",
  url: "https://codersmill.com",
} as const;

// The builder tools CodersMill is the home of, at /website-builder/.
export const builderName = "Website Builder";

export interface NavItem {
  label: string;
  href: string;
  /** Shown on the section page, and on the page until it is written. */
  description: string;
  /** Another site, opened in a new tab. */
  external?: boolean;
  /** An Iconify icon class shown beside it in the menu, e.g. "icon-[tabler--tools]". */
  icon?: string;
}

export interface NavSection {
  label: string;
  /** The section's own page, which lists its items. */
  href: string;
  description: string;
  items: NavItem[];
}

// The main menu: each section has its own page and a submenu. Pages that are
// not written yet show a placeholder (src/components/codersmill/placeholder-page.astro).
export const navigation: NavSection[] = [
  {
    label: "Services",
    href: "/services/",
    description: "How Coders Mill helps, from the first conversation on.",
    items: [
      {
        label: "Consultation",
        href: "/services/consultation/",
        icon: "icon-[tabler--messages]",
        description: "Talk through your goals and plan the right next step.",
      },
      {
        label: "Design",
        href: "/services/design/",
        icon: "icon-[tabler--palette]",
        description: "Shape how your website and systems look and work.",
      },
      {
        label: "Implementation",
        href: "/services/implementation/",
        icon: "icon-[tabler--tools]",
        description: "Build and set up what was planned and designed.",
      },
      {
        label: "Training",
        href: "/services/training/",
        icon: "icon-[tabler--school]",
        description: "Learn to run and update what was built.",
      },
      {
        label: "Support",
        href: "/services/support/",
        icon: "icon-[tabler--lifebuoy]",
        description: "Help when you need it, after launch.",
      },
    ],
  },
  {
    label: "Projects",
    href: "/projects/",
    description: "The kinds of projects Coders Mill takes on.",
    items: [
      {
        label: "Websites",
        href: "/projects/websites/",
        icon: "icon-[tabler--world-www]",
        description: "Websites built to be easy to run and update.",
      },
      {
        label: "Networking",
        href: "/projects/networking/",
        icon: "icon-[tabler--network]",
        description: "Networks that keep your people and devices connected.",
      },
      {
        label: "Back office",
        href: "/projects/backoffice/",
        icon: "icon-[tabler--building]",
        description: "The systems behind the day-to-day running of a business.",
      },
      {
        label: "IoT",
        href: "/projects/iot/",
        icon: "icon-[tabler--cpu]",
        description: "Connected devices and the data they collect.",
      },
      {
        label: "Automation",
        href: "/projects/automation/",
        icon: "icon-[tabler--robot]",
        description: "Repetitive work, handled automatically.",
      },
    ],
  },
  {
    label: "Resources",
    href: "/resources/",
    description: "Reading, documentation, tools, and code.",
    items: [
      {
        label: "Blog",
        href: "/resources/blog/",
        icon: "icon-[tabler--article]",
        description: "News and articles from Coders Mill.",
      },
      {
        label: "Docs",
        href: "/docs/",
        icon: "icon-[tabler--book]",
        description: "Documentation for the Coders Mill tools.",
      },
      {
        label: "Website builder",
        href: "/website-builder/",
        icon: "icon-[tabler--layout-dashboard]",
        description: "Build and style Astro websites from ready-made blocks.",
      },
      {
        label: "Discord",
        href: "/resources/discord/",
        icon: "icon-[tabler--brand-discord]",
        description:
          "Join the Coders Mill community: ask questions, share what you're building, and get help.",
      },
      {
        label: "Public GitHub",
        href: "https://github.com/sonaventures",
        icon: "icon-[tabler--brand-github]",
        description: "Coders Mill's public code on GitHub.",
        external: true,
      },
    ],
  },
  {
    label: "Us",
    href: "/us/",
    description: "Who Coders Mill is and how it works.",
    items: [
      {
        label: "Who we are",
        href: "/us/who-we-are/",
        icon: "icon-[tabler--users-group]",
        description: "The people and the story behind Coders Mill.",
      },
      {
        label: "Mission & philosophy",
        href: "/us/mission/",
        icon: "icon-[tabler--target-arrow]",
        description: "What Coders Mill sets out to do, and why.",
      },
      {
        label: "Our approach",
        href: "/us/our-approach/",
        icon: "icon-[tabler--route]",
        description: "How a project runs, from start to finish.",
      },
      {
        label: "The squad",
        href: "/us/the-squad/",
        icon: "icon-[tabler--users]",
        description: "Meet the team.",
      },
      {
        label: "Join us",
        href: "/us/join-us/",
        icon: "icon-[tabler--user-plus]",
        description: "Work with Coders Mill.",
      },
      {
        label: "Contact us",
        href: "/us/contact/",
        icon: "icon-[tabler--mail]",
        description: "Get in touch.",
      },
    ],
  },
];

// The button beside the menu: sign-in to EmDash's admin (the blog's CMS),
// through Cloudflare Access.
export const loginLink = {
  label: "Log in",
  href: "/_emdash/admin",
} as const;

/** The section and item for a path, e.g. "/services/design/". */
export function findNavItem(path: string) {
  for (const section of navigation)
    for (const item of section.items)
      if (item.href === path) return { section, item };
  return null;
}

export const pageDescriptions = {
  home: `${host.name}: websites, networking, back office, IoT, and automation, from the first conversation to support after launch.`,
  about: `About ${siteName}, the home of ${builderName}, and how its tools work.`,
} as const;
