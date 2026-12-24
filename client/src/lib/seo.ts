// Per-route SEO metadata. Used by script/prerender.ts to write each page's <head>
// at build time, and by <RouteMeta /> to keep the title in sync during client-side navigation.

export const SITE_URL = "https://eazytaxes.com";
export const SITE_NAME = "Eazytaxes";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/logo.jpg`;

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  /** Short name used in breadcrumbs. Omit for the homepage. */
  crumb?: string;
  /** Service name, adds Service schema when set. */
  service?: string;
  changefreq?: "weekly" | "monthly" | "yearly";
  priority?: number;
}

export const PUBLIC_PAGES: PageMeta[] = [
  {
    path: "/",
    title: "Eazytaxes | US Tax, Assurance & CFO Services for Founders",
    description:
      "US-based tax filing, IRS resolution, SOC 2, 409A valuations and fractional CFO support for founders, cross-border businesses and individuals.",
    changefreq: "monthly",
    priority: 1.0,
  },
  {
    path: "/ustax",
    title: "US Business & Individual Tax Filing | Eazytaxes",
    description:
      "Federal and state tax returns for individuals, LLCs and corporations, with clear upfront pricing and a secure document portal.",
    crumb: "Tax & Compliance",
    service: "US tax preparation and filing",
    priority: 0.9,
  },
  {
    path: "/tax-resolution",
    title: "IRS Notice, Audit & Back Tax Help | Eazytaxes",
    description:
      "Got an IRS notice or facing an audit? We handle notice responses, audit representation, unfiled returns and back-tax resolution.",
    crumb: "Tax Resolution",
    service: "IRS tax resolution and audit representation",
    priority: 0.9,
  },
  {
    path: "/assurance-soc2",
    title: "SOC 2 Audits, Reviews & Compilations | Eazytaxes",
    description:
      "SOC 2 Type 1 and Type 2 engagements, plus financial statement reviews and compilations for startups, lenders and investors.",
    crumb: "Assurance & SOC 2",
    service: "SOC 2 and financial statement assurance",
    priority: 0.9,
  },
  {
    path: "/cfo-advisory",
    title: "Fractional CFO Services for Startups | Eazytaxes",
    description:
      "Fractional CFO support from pre-seed to Series B: financial models, fundraising preparation, board reporting and M&A, without a full-time hire.",
    crumb: "CFO & Advisory",
    service: "Fractional CFO and financial advisory",
    priority: 0.9,
  },
  {
    path: "/valuations",
    title: "409A & Business Valuations | Eazytaxes",
    description:
      "Audit-defensible 409A valuations for seed and Series A+ startups, plus business valuations for M&A, gifting and litigation support.",
    crumb: "Valuations",
    service: "409A and business valuation",
    priority: 0.9,
  },
  {
    path: "/us-formation",
    title: "Form a US LLC or C-Corp From Any Country | Eazytaxes",
    description:
      "US company formation for founders anywhere: LLC or Delaware C-corp, EIN, registered agent and US bank account, with tax compliance from day one.",
    crumb: "US Formation",
    service: "US company formation for non-residents",
    priority: 0.9,
  },
  {
    path: "/formation",
    title: "LLC Formation Packages & Pricing | Eazytaxes",
    description:
      "Compare Eazytaxes LLC formation packages and start your filing online in about 10 minutes.",
    crumb: "LLC Formation Packages",
    priority: 0.6,
  },
  {
    path: "/resources",
    title: "US Tax Guides & Resources | Eazytaxes",
    description:
      "Tax season updates, planning guides and official IRS resources for individuals, founders and businesses, selected by the Eazytaxes team.",
    crumb: "Resources",
    changefreq: "weekly",
    priority: 0.7,
  },
  {
    path: "/careers",
    title: "Careers at Eazytaxes | US Tax & Advisory Jobs",
    description:
      "Open roles in US tax, audit, advisory and marketing at Eazytaxes. See salary ranges and apply online.",
    crumb: "Careers",
    priority: 0.5,
  },
  {
    path: "/contact",
    title: "Contact Eazytaxes | Book a Tax or Advisory Consultation",
    description:
      "Talk to the Eazytaxes team about US tax, formation, SOC 2, 409A or CFO services. Email contact@eazytaxes.com or call +1 206-886-0475.",
    crumb: "Contact",
    priority: 0.7,
  },
  {
    path: "/privacy-policy",
    title: "Privacy Policy | Eazytaxes",
    description: "How Eazytaxes Inc. collects, uses and protects your personal information.",
    crumb: "Privacy Policy",
    changefreq: "yearly",
    priority: 0.2,
  },
  {
    path: "/terms-of-service",
    title: "Terms of Service | Eazytaxes",
    description: "The terms and conditions that apply to using the Eazytaxes website and services.",
    crumb: "Terms of Service",
    changefreq: "yearly",
    priority: 0.2,
  },
  {
    path: "/cookie-notice",
    title: "Cookie Notice | Eazytaxes",
    description: "Which cookies the Eazytaxes website uses and how to manage them.",
    crumb: "Cookie Notice",
    changefreq: "yearly",
    priority: 0.2,
  },
];

/** Routes that need sign-in or are steps in a flow. Served from a no-content shell with noindex. */
export const APP_ROUTES = [
  "/auth",
  "/dashboard",
  "/checkout",
  "/onboarding",
  "/profile-onboarding",
  "/questionnaire",
  "/EazytaxesAdmin",
  "/formation/get-started",
  "/formation/recommendation",
  "/blog-review",
  "/careers/*",
];

export function findPage(pathname: string): PageMeta | undefined {
  return PUBLIC_PAGES.find((p) => p.path === pathname);
}

export const canonicalUrl = (path: string) => (path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`);

const ORG_ID = `${SITE_URL}/#organization`;

export const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "AccountingService",
  "@id": ORG_ID,
  name: "Eazytaxes Inc.",
  alternateName: "Eazytaxes",
  url: `${SITE_URL}/`,
  logo: DEFAULT_OG_IMAGE,
  image: DEFAULT_OG_IMAGE,
  description:
    "US-based professional services firm offering tax compliance, IRS resolution, assurance and SOC 2, CFO advisory, 409A valuations and US business formation.",
  email: "contact@eazytaxes.com",
  telephone: "+1-206-886-0475",
  address: {
    "@type": "PostalAddress",
    streetAddress: "8 The Green, STE A",
    addressLocality: "Dover",
    addressRegion: "DE",
    postalCode: "19901",
    addressCountry: "US",
  },
  areaServed: "Worldwide",
  knowsAbout: [
    "US tax preparation",
    "IRS tax resolution",
    "SOC 2",
    "409A valuation",
    "Fractional CFO services",
    "US company formation for non-residents",
  ],
  // Add official profile URLs (LinkedIn, Clutch, Crunchbase, etc.) here once they exist.
  sameAs: [] as string[],
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: `${SITE_URL}/`,
  name: SITE_NAME,
  publisher: { "@id": ORG_ID },
};

/** JSON-LD objects for a page. */
export function pageSchemas(page: PageMeta): object[] {
  const schemas: object[] = [organizationSchema];
  if (page.path === "/") {
    schemas.push(websiteSchema);
    return schemas;
  }
  schemas.push({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: page.crumb ?? page.title, item: canonicalUrl(page.path) },
    ],
  });
  if (page.service) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "Service",
      name: page.service,
      serviceType: page.service,
      description: page.description,
      url: canonicalUrl(page.path),
      provider: { "@id": ORG_ID },
      areaServed: "Worldwide",
    });
  }
  return schemas;
}
