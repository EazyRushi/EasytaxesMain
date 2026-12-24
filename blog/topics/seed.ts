// Starter evergreen topics, grouped by the firm's services. Each topic names the official pages the
// article must be written from; facts in the draft must match quoted lines from those pages.
//   pnpm tsx blog/topics/seed.ts --check          fetch every source URL and report failures
//   BLOG_DB_URL=... pnpm tsx blog/topics/seed.ts --write   insert topics whose sources all load

export type TopicKind = "term" | "problem" | "solution" | "comparison";
export interface SeedTopic {
  kind: TopicKind;
  title: string;
  angle: string;
  source_key: string;
  urls: string[];
  priority?: number;
}

const IRS = "https://www.irs.gov";
const SBSE = `${IRS}/businesses/small-businesses-self-employed`;
const INTL = `${IRS}/individuals/international-taxpayers`;
const CODE = (s: string) => `https://www.law.cornell.edu/uscode/text/26/${s}`;

export const TOPICS: SeedTopic[] = [
  // Foreign-owned US companies and formation -----------------------------------------------
  { kind: "term", title: "What is a disregarded entity?", angle: "How the IRS treats a single-member LLC, when it is disregarded, and what that means for filing", source_key: "irs-guidance", urls: [`${SBSE}/single-member-limited-liability-companies`], priority: 90 },
  { kind: "term", title: "What is Form 5472 and who must file it?", angle: "Reporting corporations and foreign-owned disregarded entities, what is reported, due date and penalties", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5472`], priority: 95 },
  { kind: "problem", title: "Missed filing Form 5472 for a foreign-owned LLC: what happens and what to do", angle: "Penalties stated in the instructions, and the steps to file late correctly", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5472`], priority: 90 },
  { kind: "solution", title: "How a non-resident gets an EIN for a US company", angle: "Who needs an EIN, how to apply when you have no SSN or ITIN, Form SS-4 options", source_key: "irs-guidance", urls: [`${SBSE}/employer-identification-number`, `${IRS}/instructions/iss4`], priority: 90 },
  { kind: "comparison", title: "LLC vs C-corporation for foreign founders: how each is taxed", angle: "Default classification, entity elections, and filing obligations for each", source_key: "irs-guidance", urls: [`${SBSE}/limited-liability-company-llc`, `${IRS}/pub/irs-pdf/f8832.pdf`], priority: 85 },
  { kind: "term", title: "What is Form 8832 (entity classification election)?", angle: "Default classification rules and when an LLC elects to be taxed as a corporation", source_key: "irs-guidance", urls: [`${IRS}/pub/irs-pdf/f8832.pdf`], priority: 70 },
  { kind: "term", title: "What is an S corporation election (Form 2553)?", angle: "Who can elect, the shareholder rules that exclude nonresident aliens, timing", source_key: "irs-guidance", urls: [`${IRS}/instructions/i2553`], priority: 65 },
  { kind: "term", title: "What is a registered agent and why every US company needs one", angle: "Use the California FTB LLC page for state requirements; keep claims to what it states", source_key: "ca-ftb", urls: ["https://www.ftb.ca.gov/file/business/types/limited-liability-company/index.html"], priority: 40 },
  { kind: "solution", title: "How a foreign-owned single-member LLC files Form 5472 with a pro forma Form 1120", angle: "Step by step from the Form 5472 instructions, including where and how to file", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5472`], priority: 85 },
  { kind: "term", title: "Section 6038A explained: reporting for 25% foreign-owned US corporations", angle: "What the code section requires, in plain English, with the Form 5472 link", source_key: "us-code", urls: [CODE("6038A"), `${IRS}/instructions/i5472`], priority: 60 },

  // Non-resident and cross-border individuals ----------------------------------------------
  { kind: "term", title: "Nonresident alien vs resident alien: how the IRS decides", angle: "Green card test and substantial presence test, with the day-count rules", source_key: "irs-guidance", urls: [`${INTL}/determining-an-individuals-tax-residency-status`, `${INTL}/substantial-presence-test`], priority: 90 },
  { kind: "term", title: "What is the substantial presence test?", angle: "The 183-day formula, exempt individuals, and closer connection exceptions", source_key: "irs-guidance", urls: [`${INTL}/substantial-presence-test`], priority: 85 },
  { kind: "comparison", title: "Form 1040 vs Form 1040-NR: which one should you file?", angle: "Who files each, what income is taxed, and dual-status years", source_key: "irs-guidance", urls: [`${INTL}/taxation-of-nonresident-aliens`, `${IRS}/instructions/i1040nr`], priority: 85 },
  { kind: "term", title: "What is effectively connected income (ECI)?", angle: "How ECI differs from FDAP income for nonresidents and how each is taxed", source_key: "irs-guidance", urls: [`${INTL}/effectively-connected-income-eci`], priority: 70 },
  { kind: "term", title: "What is FDAP income and the 30% withholding rule?", angle: "Fixed or determinable income, the 30% rate, and how treaties can reduce it", source_key: "irs-guidance", urls: [`${INTL}/fixed-determinable-annual-or-periodical-fdap-income`], priority: 65 },
  { kind: "term", title: "What is an ITIN and who needs one?", angle: "Who must apply, Form W-7, and when an ITIN expires", source_key: "irs-guidance", urls: [`${IRS}/individuals/individual-taxpayer-identification-number`], priority: 80 },
  { kind: "solution", title: "How to apply for an ITIN with Form W-7", angle: "Documents, acceptance agents, and timelines from the official instructions", source_key: "irs-guidance", urls: [`${IRS}/instructions/iw7`], priority: 70 },
  { kind: "term", title: "What is Form W-8BEN and when do you give it?", angle: "Certifying foreign status to a US payer, treaty claims, and how long it lasts", source_key: "irs-guidance", urls: [`${IRS}/instructions/iw8ben`], priority: 75 },
  { kind: "comparison", title: "W-8BEN vs W-8BEN-E: which form does a foreign payee use?", angle: "Individuals vs entities, and what each certifies", source_key: "irs-guidance", urls: [`${IRS}/instructions/iw8ben`, `${IRS}/instructions/iw8bene`], priority: 60 },
  { kind: "term", title: "What is a dual-status tax year?", angle: "Arrival or departure years, what return to file, and restrictions", source_key: "irs-guidance", urls: [`${INTL}/taxation-of-dual-status-individuals`], priority: 55 },
  { kind: "term", title: "How US tax treaties reduce tax for non-residents", angle: "How treaty benefits are claimed (Form 8833 disclosures, W-8BEN), staying with what the IRS pages state", source_key: "irs-guidance", urls: [`${INTL}/tax-treaties`, `${IRS}/pub/irs-pdf/f8833.pdf`], priority: 60 },
  { kind: "term", title: "US expats: the foreign earned income exclusion explained", angle: "Who qualifies, the bona fide residence and physical presence tests, Form 2555", source_key: "irs-guidance", urls: [`${INTL}/foreign-earned-income-exclusion`, `${IRS}/instructions/i2555`], priority: 75 },
  { kind: "comparison", title: "Foreign earned income exclusion vs foreign tax credit", angle: "How each avoids double tax and when one is used over the other", source_key: "irs-guidance", urls: [`${INTL}/foreign-earned-income-exclusion`, `${INTL}/foreign-tax-credit`], priority: 65 },
  { kind: "term", title: "What is the foreign tax credit?", angle: "Who can claim it, qualifying taxes, Form 1116", source_key: "irs-guidance", urls: [`${INTL}/foreign-tax-credit`, `${IRS}/instructions/i1116`], priority: 60 },

  // Foreign accounts: FBAR, FATCA, BOI -------------------------------------------------------
  { kind: "term", title: "What is the FBAR (FinCEN Form 114)?", angle: "Who must file, the aggregate threshold, the deadline and extension", source_key: "irs-guidance", urls: [`${SBSE}/report-of-foreign-bank-and-financial-accounts-fbar`], priority: 95 },
  { kind: "problem", title: "Missed FBAR filings: what the penalties are and how to catch up", angle: "Penalties stated by the IRS, and the streamlined procedures for catching up", source_key: "irs-guidance", urls: [`${SBSE}/report-of-foreign-bank-and-financial-accounts-fbar`, `${INTL}/streamlined-filing-compliance-procedures`], priority: 85 },
  { kind: "comparison", title: "FBAR vs Form 8938 (FATCA): do you need to file both?", angle: "Who files each, thresholds, where filed; use the IRS comparison page", source_key: "irs-guidance", urls: [`${IRS}/businesses/comparison-of-form-8938-and-fbar-requirements`], priority: 85 },
  { kind: "term", title: "What is Form 8938 (statement of specified foreign financial assets)?", angle: "Thresholds by filing status and residence, what counts as a specified asset", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8938`], priority: 70 },
  { kind: "term", title: "Beneficial ownership information (BOI) reporting: who must report now", angle: "Current FinCEN rules and exemptions as stated in the FAQs; note dates exactly", source_key: "fincen", urls: ["https://www.fincen.gov/boi-faqs"], priority: 80 },
  { kind: "solution", title: "Streamlined filing compliance procedures for unreported foreign income", angle: "Eligibility, domestic vs foreign offshore procedures, what is filed", source_key: "irs-guidance", urls: [`${INTL}/streamlined-filing-compliance-procedures`], priority: 70 },

  // IRS notices and problems -----------------------------------------------------------------
  { kind: "problem", title: "Got an IRS CP2000 notice? What it means and how to respond", angle: "Why it was sent, response deadline, agreeing vs disagreeing", source_key: "irs-guidance", urls: [`${IRS}/individuals/understanding-your-cp2000-notice`], priority: 95 },
  { kind: "problem", title: "Got an IRS CP14 notice (balance due)? What to do", angle: "What the notice says, paying, payment plans, disputing", source_key: "irs-guidance", urls: [`${IRS}/individuals/understanding-your-cp14-notice`], priority: 90 },
  { kind: "problem", title: "Got an IRS CP501 or CP503 reminder notice? What to do", angle: "Reminder notice sequence and the steps to resolve", source_key: "irs-guidance", urls: [`${IRS}/individuals/understanding-your-cp501-notice`, `${IRS}/individuals/understanding-your-cp503-notice`], priority: 70 },
  { kind: "problem", title: "Got an IRS CP2000 for a foreign-owned or small business? Common causes", angle: "Stay with the notice page; explain mismatched information returns", source_key: "irs-guidance", urls: [`${IRS}/individuals/understanding-your-cp2000-notice`], priority: 40 },
  { kind: "solution", title: "How to set up an IRS payment plan", angle: "Short-term vs long-term plans, eligibility, fees as listed", source_key: "irs-guidance", urls: [`${IRS}/payments/payment-plans-installment-agreements`], priority: 85 },
  { kind: "term", title: "What is an offer in compromise?", angle: "Eligibility, how the IRS evaluates offers, application fee", source_key: "irs-guidance", urls: [`${IRS}/payments/offer-in-compromise`], priority: 75 },
  { kind: "term", title: "What is first-time penalty abatement?", angle: "Which penalties qualify and how to request relief", source_key: "irs-guidance", urls: [`${IRS}/payments/penalty-relief-due-to-first-time-abate-or-other-administrative-waiver`], priority: 80 },
  { kind: "term", title: "Reasonable cause penalty relief explained", angle: "What counts as reasonable cause and what to provide", source_key: "irs-guidance", urls: [`${IRS}/payments/penalty-relief-for-reasonable-cause`], priority: 65 },
  { kind: "problem", title: "Haven't filed taxes in years? How to get back on track", angle: "Filing past due returns, what the IRS says about prior years", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/filing-past-due-tax-returns`], priority: 85 },
  { kind: "term", title: "What is the failure-to-file vs failure-to-pay penalty?", angle: "How each is calculated and how they combine", source_key: "irs-guidance", urls: [`${IRS}/payments/failure-to-file-penalty`, `${IRS}/payments/failure-to-pay-penalty`], priority: 75 },
  { kind: "term", title: "What is Form 2848 (power of attorney) and when do you need it?", angle: "Who can represent you before the IRS and what the form authorizes", source_key: "irs-guidance", urls: [`${IRS}/instructions/i2848`], priority: 60 },
  { kind: "problem", title: "Your business is being audited: what an IRS audit involves", angle: "How audits are conducted, notification by mail, your rights", source_key: "irs-guidance", urls: [`${SBSE}/irs-audits`], priority: 70 },
  { kind: "term", title: "What is an IRS tax lien vs a levy?", angle: "Definitions, when each happens, how to resolve", source_key: "irs-guidance", urls: [`${SBSE}/understanding-a-federal-tax-lien`, `${SBSE}/what-is-a-levy`], priority: 60 },

  // Business tax basics ------------------------------------------------------------------------
  { kind: "term", title: "What are estimated tax payments and who must make them?", angle: "Who must pay, due dates, safe harbor rules", source_key: "irs-guidance", urls: [`${SBSE}/estimated-taxes`], priority: 80 },
  { kind: "term", title: "What is self-employment tax?", angle: "Rates, who pays, Schedule SE", source_key: "irs-guidance", urls: [`${SBSE}/self-employment-tax-social-security-and-medicare-taxes`], priority: 75 },
  { kind: "comparison", title: "Employee vs independent contractor: how the IRS decides", angle: "Behavioral, financial and relationship factors; Form SS-8", source_key: "irs-guidance", urls: [`${SBSE}/independent-contractor-self-employed-or-employee`], priority: 70 },
  { kind: "term", title: "What is Form 1099-NEC and when must you file it?", angle: "Who receives one, thresholds and deadlines as stated in the instructions", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1099mec`], priority: 65 },
  { kind: "term", title: "What is Form W-9 and why vendors ask for it?", angle: "Purpose, who completes it, TIN certification", source_key: "irs-guidance", urls: [`${IRS}/instructions/iw9`], priority: 55 },
  { kind: "term", title: "What is the qualified business income (QBI) deduction?", angle: "Who qualifies and the basic limits, Form 8995", source_key: "irs-guidance", urls: [`${IRS}/newsroom/qualified-business-income-deduction`], priority: 55 },
  { kind: "term", title: "What is depreciation and the Section 179 deduction?", angle: "How businesses recover asset costs; stay with Publication 946 wording", source_key: "irs-guidance", urls: [`${IRS}/publications/p946`], priority: 45 },
  { kind: "term", title: "What business expenses are deductible?", angle: "Ordinary and necessary test, common categories from Publication 535 or its successor page", source_key: "irs-guidance", urls: [`${SBSE}/deducting-business-expenses`], priority: 60 },
  { kind: "term", title: "What is a tax extension (Form 4868 and Form 7004)?", angle: "Extension to file is not an extension to pay; deadlines", source_key: "irs-guidance", urls: [`${IRS}/forms-pubs/extension-of-time-to-file-your-tax-return`, `${IRS}/instructions/i7004`], priority: 70 },
  { kind: "term", title: "What is the research and development (R&D) tax credit?", angle: "Qualified research basics and Form 6765, including the payroll tax election for small businesses", source_key: "irs-guidance", urls: [`${IRS}/instructions/i6765`], priority: 50 },
  { kind: "term", title: "Payroll taxes explained: Form 941 and Form 940", angle: "What each covers, deposit schedules, filing frequency", source_key: "irs-guidance", urls: [`${IRS}/instructions/i941`, `${IRS}/instructions/i940`], priority: 55 },

  // Startups, CFO, valuations, assurance -----------------------------------------------------
  { kind: "term", title: "What is a 409A valuation and why startups need one?", angle: "Section 409A deferred compensation rules in plain English; stay with the code text", source_key: "us-code", urls: [CODE("409A")], priority: 75 },
  { kind: "term", title: "What is an 83(b) election?", angle: "Section 83(b) timing and effect on restricted stock, from the code text", source_key: "us-code", urls: [CODE("83")], priority: 75 },
  { kind: "term", title: "What is qualified small business stock (Section 1202)?", angle: "The exclusion and its requirements as stated in the code", source_key: "us-code", urls: [CODE("1202")], priority: 55 },
  { kind: "comparison", title: "ISOs vs NSOs: how startup stock options are taxed", angle: "Use Publication 525 sections on stock options; keep to what it states", source_key: "irs-guidance", urls: [`${IRS}/publications/p525`], priority: 50 },
  { kind: "term", title: "What is the California LLC annual tax and fee?", angle: "The annual tax and LLC fee as stated by FTB", source_key: "ca-ftb", urls: ["https://www.ftb.ca.gov/file/business/types/limited-liability-company/index.html"], priority: 45 },

  // India and NRIs ------------------------------------------------------------------------------
  { kind: "term", title: "US tax for Indian residents with US income: the basics", angle: "Nonresident taxation, FDAP withholding and treaty claims from the IRS pages", source_key: "irs-guidance", urls: [`${INTL}/taxation-of-nonresident-aliens`, `${INTL}/tax-treaties`], priority: 55 },
];

// CLI ------------------------------------------------------------------------------------------

async function main() {
  const { fetchArticleText } = await import("../worker/text");
  const check = process.argv.includes("--check") || process.argv.includes("--write");
  const ok: SeedTopic[] = [];
  for (const t of TOPICS) {
    if (!check) { ok.push(t); continue; }
    const failures: string[] = [];
    for (const url of t.urls) {
      try {
        const text = await fetchArticleText(url, url.includes("irs.gov") ? "field--name-body" : undefined);
        if (text.length < 800) failures.push(`${url} (only ${text.length} chars)`);
      } catch (e) {
        failures.push(`${url} (${(e as Error).message})`);
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    if (failures.length) console.log(`✗ ${t.title}\n    ${failures.join("\n    ")}`);
    else ok.push(t);
  }
  console.log(`\n${ok.length} of ${TOPICS.length} topics have working sources`);

  if (process.argv.includes("--write")) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.BLOG_DB_URL!);
    let added = 0;
    for (const t of ok) {
      const rows = await sql`insert into topics (kind, title, angle, source_key, source_urls, priority)
        values (${t.kind}, ${t.title}, ${t.angle}, ${t.source_key}, ${t.urls}, ${t.priority ?? 50})
        on conflict (title) do nothing returning id`;
      if (rows[0]) added++;
    }
    console.log(`inserted ${added} new topics`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
