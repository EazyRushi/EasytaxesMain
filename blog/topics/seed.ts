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
  // Batch 2 (December 2026): more terms, problems and how-tos for the same clients ----------
  { kind: "term", title: "What is a pro forma Form 1120?", angle: "Why a foreign-owned disregarded entity files it, what goes on it, and what doesn't", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5472`], priority: 60 },
  { kind: "term", title: "What is a reportable related party transaction on Form 5472?", angle: "Which transactions between the LLC and its foreign owner count, with examples from the instructions", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5472`], priority: 55 },
  { kind: "term", title: "What is Form 1120-F?", angle: "Which foreign corporations file it, US trade or business, and due dates", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1120f`], priority: 55 },
  { kind: "term", title: "What is Form 1042-S?", angle: "Who issues it, what income it reports for foreign persons, and the deadline", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1042s`], priority: 60 },
  { kind: "term", title: "What is Form 1042 (annual withholding return for foreign persons)?", angle: "Who files it, how it relates to Form 1042-S, and due dates", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1042`], priority: 50 },
  { kind: "term", title: "What is Form 8233 (treaty exemption for personal services)?", angle: "Who uses it, which income it covers, and how it differs from W-8BEN", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8233`], priority: 50 },
  { kind: "term", title: "What is Form 8840 (closer connection exception statement)?", angle: "Who can claim it, the conditions, and the filing deadline", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8840`, `${INTL}/closer-connection-exception-to-the-substantial-presence-test`], priority: 50 },
  { kind: "term", title: "What is Form 8843 and who must file it?", angle: "Students, teachers and trainees who are exempt individuals, and what the form asks", source_key: "irs-guidance", urls: [`${IRS}/forms-pubs/about-form-8843`, `${INTL}/substantial-presence-test`], priority: 60 },
  { kind: "term", title: "What is FIRPTA withholding when a foreign person sells US property?", angle: "Who withholds, the rate, and Forms 8288 and 8288-A", source_key: "irs-guidance", urls: [`${INTL}/firpta-withholding`], priority: 60 },
  { kind: "term", title: "What is backup withholding?", angle: "When a payer must withhold, the rate, and how to stop it", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/backup-withholding`], priority: 50 },
  { kind: "term", title: "What is a US tax treaty tie-breaker rule?", angle: "How residency is decided when two countries both treat you as resident; Form 8833", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8833`], priority: 45 },
  { kind: "term", title: "What is Form 8833 (treaty-based return position)?", angle: "When you must disclose a treaty position and the penalty for not doing so", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8833`], priority: 45 },
  { kind: "term", title: "What is the departure tax for people leaving the US (sailing permit)?", angle: "Certificate of compliance, Forms 1040-C and 2063, who needs one", source_key: "irs-guidance", urls: [`${INTL}/departing-aliens-and-the-sailing-permit`], priority: 45 },
  { kind: "term", title: "What is Form 3520-A (foreign trust annual information return)?", angle: "Who files it, how it differs from Form 3520, and the deadline", source_key: "irs-guidance", urls: [`${IRS}/instructions/i3520a`], priority: 40 },
  { kind: "term", title: "What is Form 5471?", angle: "US persons with interests in foreign corporations, filer categories, and penalties", source_key: "irs-guidance", urls: [`${IRS}/instructions/i5471`], priority: 55 },
  { kind: "term", title: "What is Form 8865?", angle: "US persons with interests in foreign partnerships, categories and penalties", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8865`], priority: 40 },
  { kind: "term", title: "What is Form 8858 (foreign disregarded entities)?", angle: "Who files it and what is reported", source_key: "irs-guidance", urls: [`${IRS}/instructions/i8858`], priority: 40 },
  { kind: "term", title: "What is a foreign financial account for FBAR purposes?", angle: "Which accounts count, signature authority, and the $10,000 total", source_key: "fincen", urls: [`${SBSE}/report-of-foreign-bank-and-financial-accounts-fbar`], priority: 55 },
  { kind: "term", title: "What is Form 1065 (partnership return)?", angle: "Who files it, Schedule K-1, and the March 15 due date", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1065`], priority: 55 },
  { kind: "term", title: "What is Schedule K-1?", angle: "What partners and S corporation shareholders receive, and how they use it", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1065sk1`], priority: 55 },
  { kind: "term", title: "What is Form 1120 (US corporation income tax return)?", angle: "Who files, due dates, and the extension on Form 7004", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1120`], priority: 55 },
  { kind: "term", title: "What is Form 1120-S?", angle: "S corporation return, due date, and shareholder K-1s", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1120s`], priority: 55 },
  { kind: "term", title: "What is reasonable compensation for S corporation owners?", angle: "Why the IRS expects a salary and what the IRS says about it", source_key: "irs-guidance", urls: [`${SBSE}/s-corporation-compensation-and-medical-insurance-issues`], priority: 60 },
  { kind: "term", title: "What is the de minimis safe harbor for business purchases?", angle: "The $2,500 election for small items and how to make it", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/tangible-property-final-regulations`], priority: 45 },
  { kind: "term", title: "What is bonus depreciation?", angle: "How it works with Section 179, using the IRS publication", source_key: "irs-guidance", urls: [`${IRS}/publications/p946`], priority: 50 },
  { kind: "term", title: "What is the cash vs accrual method of accounting?", angle: "Who can use each and how to change, from Publication 538", source_key: "irs-guidance", urls: [`${IRS}/publications/p538`], priority: 55 },
  { kind: "term", title: "What is a tax year: calendar vs fiscal year?", angle: "Rules from Publication 538 and how to change a tax year", source_key: "irs-guidance", urls: [`${IRS}/publications/p538`], priority: 40 },
  { kind: "term", title: "What is the business meal deduction?", angle: "The 50% rule and records needed, from Publication 463", source_key: "irs-guidance", urls: [`${IRS}/publications/p463`], priority: 50 },
  { kind: "term", title: "What is the standard mileage rate and how do you use it?", angle: "When it can be used instead of actual expenses and the records required", source_key: "irs-guidance", urls: [`${IRS}/tax-professionals/standard-mileage-rates`, `${IRS}/publications/p463`], priority: 50 },
  { kind: "term", title: "What is an accountable plan for employee reimbursements?", angle: "Rules that keep reimbursements tax-free, from Publication 463", source_key: "irs-guidance", urls: [`${IRS}/publications/p463`], priority: 40 },
  { kind: "term", title: "What is the Work Opportunity Tax Credit (WOTC)?", angle: "Target groups, Form 8850 timing, and how employers claim it", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/work-opportunity-tax-credit`], priority: 45 },
  { kind: "term", title: "What is the small business health care tax credit?", angle: "Who qualifies, SHOP coverage and Form 8941", source_key: "irs-guidance", urls: [`${IRS}/affordable-care-act/employers/small-business-health-care-tax-credit-and-the-shop-marketplace`], priority: 40 },
  { kind: "term", title: "What is Form W-4 and how should employees fill it in?", angle: "What each step does and when to submit a new one", source_key: "irs-guidance", urls: [`${IRS}/forms-pubs/about-form-w-4`], priority: 45 },
  { kind: "term", title: "What is Form W-2 and when must employers file it?", angle: "Deadlines for employees and the SSA, and corrections on W-2c", source_key: "irs-guidance", urls: [`${IRS}/instructions/iw2w3`], priority: 55 },
  { kind: "term", title: "What is Form I-9 vs Form W-4 for new hires?", angle: "Keep to the IRS side: what tax forms a new employee gives the employer", source_key: "irs-guidance", urls: [`${SBSE}/hiring-employees`], priority: 35 },
  { kind: "term", title: "What is the trust fund recovery penalty?", angle: "Who can be held personally liable for unpaid payroll taxes", source_key: "irs-guidance", urls: [`${SBSE}/trust-fund-recovery-penalty`], priority: 55 },
  { kind: "term", title: "What is FUTA tax?", angle: "Who pays, the rate and credit, and Form 940 deadlines", source_key: "irs-guidance", urls: [`${IRS}/instructions/i940`], priority: 45 },
  { kind: "term", title: "What is Form 1099-K?", angle: "Payment apps and card processors, what it reports, and what to do if it's wrong", source_key: "irs-guidance", urls: [`${IRS}/businesses/understanding-your-form-1099-k`], priority: 60 },
  { kind: "term", title: "What is Form 1099-MISC vs Form 1099-NEC?", angle: "Which payments go on each form and the deadlines", source_key: "irs-guidance", urls: [`${IRS}/instructions/i1099mec`], priority: 55 },
  { kind: "term", title: "What is the net investment income tax?", angle: "The 3.8% tax, the income limits, and Form 8960", source_key: "irs-guidance", urls: [`${IRS}/individuals/net-investment-income-tax`], priority: 55 },
  { kind: "term", title: "What is the additional Medicare tax?", angle: "The 0.9% tax, thresholds, and employer withholding", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/questions-and-answers-for-the-additional-medicare-tax`], priority: 45 },
  { kind: "term", title: "What is the alternative minimum tax (AMT)?", angle: "Who it affects, ISOs, and Form 6251", source_key: "irs-guidance", urls: [`${IRS}/instructions/i6251`], priority: 50 },
  { kind: "term", title: "What is the wash sale rule?", angle: "What counts as a wash sale and how the loss is treated, from Publication 550", source_key: "irs-guidance", urls: [`${IRS}/publications/p550`], priority: 45 },
  { kind: "term", title: "What is capital gains tax: short-term vs long-term?", angle: "Holding period, how each is taxed, from Topic 409", source_key: "irs-guidance", urls: [`${IRS}/taxtopics/tc409`], priority: 60 },
  { kind: "term", title: "What is the home sale exclusion (Section 121)?", angle: "The $250,000/$500,000 exclusion, ownership and use tests", source_key: "irs-guidance", urls: [`${IRS}/taxtopics/tc701`, `${IRS}/publications/p523`], priority: 55 },
  { kind: "term", title: "What is a 1031 like-kind exchange?", angle: "Real property only, timelines, and Form 8824", source_key: "irs-guidance", urls: [`${IRS}/newsroom/like-kind-exchanges-real-estate-tax-tips`], priority: 50 },
  { kind: "term", title: "What is the child tax credit?", angle: "Who qualifies, SSN requirements, and the refundable part", source_key: "irs-guidance", urls: [`${IRS}/credits-deductions/individuals/child-tax-credit`], priority: 55 },
  { kind: "term", title: "What is the earned income tax credit (EITC)?", angle: "Who qualifies, income limits, and common mistakes", source_key: "irs-guidance", urls: [`${IRS}/credits-deductions/individuals/earned-income-tax-credit-eitc`], priority: 45 },
  { kind: "term", title: "What is filing status: single, married filing jointly or separately, head of household?", angle: "How to choose, from Publication 501", source_key: "irs-guidance", urls: [`${IRS}/publications/p501`], priority: 55 },
  { kind: "term", title: "What is a dependent for US tax purposes?", angle: "Qualifying child and qualifying relative tests, from Publication 501", source_key: "irs-guidance", urls: [`${IRS}/publications/p501`], priority: 45 },
  { kind: "term", title: "What is a Roth IRA vs a traditional IRA?", angle: "Contribution and income limits, and how each is taxed", source_key: "irs-guidance", urls: [`${IRS}/retirement-plans/traditional-and-roth-iras`], priority: 50 },
  { kind: "term", title: "What is a SEP IRA for self-employed people?", angle: "Who can set one up, contribution limits, and deadlines", source_key: "irs-guidance", urls: [`${IRS}/retirement-plans/plan-sponsor/simplified-employee-pension-plan-sep`], priority: 50 },
  { kind: "term", title: "What is a Solo 401(k)?", angle: "One-participant plans, contribution rules, and Form 5500-EZ", source_key: "irs-guidance", urls: [`${IRS}/retirement-plans/one-participant-401k-plans`], priority: 50 },
  { kind: "term", title: "What is an HSA and how is it taxed?", angle: "Eligibility, contributions, and Form 8889", source_key: "irs-guidance", urls: [`${IRS}/publications/p969`], priority: 40 },
  { kind: "problem", title: "Got an IRS letter asking you to verify your identity? What to do", angle: "Letters 5071C and 4883C, how to verify, and scams to avoid", source_key: "irs-guidance", urls: [`${IRS}/identity-theft-fraud-scams/understanding-your-letter-5071c`], priority: 55 },
  { kind: "problem", title: "Got an IRS CP2501 notice? What it means", angle: "Income mismatch before a CP2000, and how to respond", source_key: "irs-guidance", urls: [`${IRS}/individuals/understanding-your-cp2501-notice`], priority: 45 },
  { kind: "problem", title: "Got an IRS CP575 letter? Your EIN confirmation explained", angle: "What the letter says, why to keep it, and how to get a copy (Letter 147C)", source_key: "irs-guidance", urls: [`${IRS}/businesses/small-businesses-self-employed/understanding-your-cp575-notice`], priority: 50 },
  { kind: "problem", title: "Made a mistake on your tax return? How to amend it", angle: "Form 1040-X, time limits, and how to track an amended return", source_key: "irs-guidance", urls: [`${IRS}/filing/file-an-amended-return`], priority: 60 },
  { kind: "problem", title: "Where's my refund? Why IRS refunds are delayed", angle: "Common causes from IRS pages and how to check status", source_key: "irs-guidance", urls: [`${IRS}/refunds/tax-season-refund-frequently-asked-questions`], priority: 45 },
  { kind: "problem", title: "Lost your EIN? How to find it", angle: "Where to look and how to get Letter 147C", source_key: "irs-guidance", urls: [`${SBSE}/lost-or-misplaced-your-ein`], priority: 50 },
  { kind: "solution", title: "How to close a business with the IRS", angle: "Final returns, payroll, and closing the EIN account, from the IRS checklist", source_key: "irs-guidance", urls: [`${SBSE}/closing-a-business`], priority: 55 },
  { kind: "solution", title: "How to change your business name or address with the IRS", angle: "Forms 8822-B and which letter to send", source_key: "irs-guidance", urls: [`${SBSE}/business-name-change`], priority: 40 },
  { kind: "solution", title: "How to get an IRS transcript", angle: "Types of transcripts, online and by Form 4506-T", source_key: "irs-guidance", urls: [`${IRS}/individuals/get-transcript`], priority: 45 },
  { kind: "solution", title: "How to pay the IRS from outside the US", angle: "Payment options for people abroad, including foreign bank wires", source_key: "irs-guidance", urls: [`${IRS}/payments/foreign-electronic-payments`], priority: 55 },
  { kind: "comparison", title: "Sole proprietor vs single-member LLC: tax differences", angle: "Both file Schedule C by default; what changes and what doesn't", source_key: "irs-guidance", urls: [`${SBSE}/single-member-limited-liability-companies`, `${SBSE}/sole-proprietorships`], priority: 55 },
  { kind: "comparison", title: "Partnership vs S corporation: how the owners are taxed", angle: "Pass-through income, self-employment tax, and K-1s", source_key: "irs-guidance", urls: [`${SBSE}/partnerships`, `${SBSE}/s-corporations`], priority: 50 },
  { kind: "comparison", title: "Tax credit vs tax deduction: what's the difference?", angle: "How each lowers the bill, with simple numbers", source_key: "irs-guidance", urls: [`${IRS}/credits-and-deductions-for-individuals`], priority: 45 },
  { kind: "comparison", title: "Form 1099 vs Form W-2: what's the difference for workers?", angle: "What each shows and what taxes the worker pays", source_key: "irs-guidance", urls: [`${SBSE}/independent-contractor-self-employed-or-employee`], priority: 45 },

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
