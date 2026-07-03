// =============================================================================
// Careers — single source of truth for all open positions.
//
// Both the Careers listing page and the JobApplication form import from here,
// so the slug (used in the URL), the display title, and the screening
// questions can never fall out of sync. To add / edit a role, change ONLY
// this file.
//
// NOTE: salary is a monthly INR range. Full-time roles are set to
// ₹35,000–₹75,000 / month and internships to ₹5,000–₹25,000 / month (stipend),
// per the client. A blank salary ("") is simply not rendered, if ever needed.
// =============================================================================

export interface JobPosting {
    /** URL-safe, unique identifier used in /careers/:slug/apply */
    slug: string;
    title: string;
    department: string;
    /** "Full-time" | "Internship" etc. */
    type: string;
    location: string;
    /** Working hours, e.g. "2 PM – 11 PM" */
    timings: string;
    experience: string;
    /** Leave "" to hide the salary line entirely. */
    salary: string;
    /** Short intro paragraph shown at the top of the details. */
    description: string;
    responsibilities: string[];
    requirements: string[];
    /** Role-specific screening questions rendered on the application form. */
    screeningQuestions: string[];
}

const LOCATION = "Nashik (On-site)";
const TIMINGS = "2 PM – 11 PM";

export const jobs: JobPosting[] = [
    {
        slug: "manager-us-tax-audit-advisory",
        title: "Manager – US Tax, Audit & Advisory (All-Rounder)",
        department: "Management",
        type: "Full-time",
        location: LOCATION,
        timings: TIMINGS,
        experience: "4 to 8 years",
        salary: "₹35,000 – ₹75,000 / month",
        description:
            "EazyTaxes Inc is looking for an all-rounder Manager to independently own client engagements end to end, covering US tax, audit, virtual CFO work, and payroll, rather than specializing in a single function. This is a managerial role for someone who can pick up any area of the practice, train themselves into it quickly, and take ownership without needing to be walked through every new task. The person will directly manage a small team and report to the founder.",
        responsibilities: [
            "Prepare, review, and sign off on US individual and business tax returns (Form 1040, 1120, 1120-S, 1065) and related state filings",
            "Handle FBAR, Form 8938, Form 1116, FEIE, and PFIC filings for clients with foreign income or assets",
            "Lead audit and assurance engagements, including workpaper review and going-concern or impairment assessments",
            "Deliver virtual CFO work for clients, including financial statement preparation, budgeting, cash flow analysis, and advisory support",
            "Oversee payroll processing and compliance for US-based clients",
            "Manage IRS correspondence, notices, and e-file issues, and represent the firm directly with clients",
            "Review and mentor associates and interns across tax, accounting, and payroll workstreams",
            "Take on new service areas as the firm grows, learning independently where needed",
        ],
        requirements: [
            "CA (ICAI) and/or CPA (AICPA); CFA or equivalent a plus",
            "4+ years of experience spanning at least two of: US tax, audit, VCFO/advisory, or payroll",
            "Demonstrated ability to self-train into new technical areas without close supervision",
            "Comfortable managing a small team and owning client relationships directly",
            "Strong written English for direct client communication",
        ],
        screeningQuestions: [
            "Which of these areas have you owned end-to-end — US tax, audit/assurance, virtual CFO, payroll? Describe your depth in each.",
            "Do you hold CA (ICAI) and/or CPA (AICPA)? Please list your credentials and license status (CFA or others welcome).",
            "Describe a time you self-trained into a new technical area without supervision and applied it on a live client engagement.",
            "Have you managed a small team and owned client relationships directly? Share an example and team size.",
            "What is your expected salary and current notice period?",
        ],
    },
    {
        slug: "us-tax-filing-associate",
        title: "US Tax Filing Associate",
        department: "US Taxation",
        type: "Full-time",
        location: LOCATION,
        timings: TIMINGS,
        experience: "1 to 3 years",
        salary: "₹35,000 – ₹75,000 / month",
        description:
            "We are hiring a US Tax Filing Associate to prepare individual and business tax returns under senior review, for a growing book of US clients across multiple states.",
        responsibilities: [
            "Prepare Form 1040 and supporting schedules (Schedule C, E) based on client documentation",
            "Assist with sales tax filings and multi-state compliance work",
            "Maintain client workpapers and intake questionnaires",
            "Support senior associates on FBAR, Form 8938, and other cross-border filings",
            "Track filing deadlines and flag delinquent or upcoming due dates",
        ],
        requirements: [
            "CA Inter, CA fresher, or commerce graduate with tax preparation exposure",
            "Willingness to learn US tax law and IRS procedures",
            "Comfortable working US hours overlap when needed",
            "Good attention to detail and written English",
        ],
        screeningQuestions: [
            "Which US tax forms have you prepared (e.g. 1040, Schedule C/E) and roughly how many returns?",
            "What is your experience with multi-state compliance or sales tax filings?",
            "Are you comfortable working the 2 PM – 11 PM shift with US-hours overlap when needed?",
            "What is your current qualification (CA Inter / CA / commerce graduate) and notice period?",
        ],
    },
    {
        slug: "accounting-associate",
        title: "Accounting Associate",
        department: "Accounting",
        type: "Full-time",
        location: LOCATION,
        timings: TIMINGS,
        experience: "1 to 4 years",
        salary: "₹35,000 – ₹75,000 / month",
        description:
            "EazyTaxes Inc is looking for an Accounting Associate to manage bookkeeping, payroll support, and financial statement preparation for US-based clients.",
        responsibilities: [
            "Maintain books of accounts for clients using QuickBooks or similar software",
            "Prepare monthly, quarterly, and annual financial statements",
            "Support payroll processing and reconciliations for US clients",
            "Assist with audit engagements, including workpaper preparation",
            "Reconcile bank statements and resolve discrepancies",
        ],
        requirements: [
            "Commerce graduate, CA Inter, or equivalent",
            "Working knowledge of US GAAP and bookkeeping software",
            "Prior experience with US-based accounting clients is a plus",
            "Strong Excel skills",
        ],
        screeningQuestions: [
            "Which bookkeeping software have you used (QuickBooks, Xero, etc.) and at what level?",
            "Describe your experience preparing financial statements and performing bank reconciliations.",
            "Have you worked with US-based accounting clients or under US GAAP? Please explain.",
            "What is your expected salary and notice period?",
        ],
    },
    {
        slug: "intern-us-taxation",
        title: "Intern – US Taxation",
        department: "US Taxation",
        type: "Internship",
        location: LOCATION,
        timings: TIMINGS,
        experience: "0 years (Students / Freshers)",
        salary: "₹5,000 – ₹25,000 / month (stipend)",
        description:
            "A hands-on internship for CA, CS, or CMA students, or recent graduates who want to build a career in US taxation. Interns will work directly under senior associates on live client files.",
        responsibilities: [
            "Assist with data entry and document organization for tax returns",
            "Support preparation of Form 1040 and basic schedules under supervision",
            "Learn IRS e-file processes and client intake workflows",
            "Shadow senior team members on review calls and client discussions",
        ],
        requirements: [
            "Pursuing CA, CS, or CMA, or a recent commerce graduate",
            "Interest in US taxation and international compliance",
            "Available full-time for the internship duration",
            "Good written English",
        ],
        screeningQuestions: [
            "Are you pursuing CA, CS, or CMA, or a recent commerce graduate? Please specify your current stage.",
            "Why are you interested in building a career in US taxation?",
            "Are you available full-time, on-site in Nashik (2 PM – 11 PM), for the full internship duration?",
            "Describe any exposure you have to accounting or tax software/tools.",
        ],
    },
    {
        slug: "marketing-intern",
        title: "Marketing Intern",
        department: "Marketing",
        type: "Internship",
        location: LOCATION,
        timings: TIMINGS,
        experience: "0 years (Students / Freshers)",
        salary: "₹5,000 – ₹25,000 / month (stipend)",
        description:
            "EazyTaxes Inc is looking for a Marketing Intern to support content, outreach, and brand-building efforts as the firm scales its US-facing tax and accounting services.",
        responsibilities: [
            "Support the LinkedIn and social media content calendar and posting",
            "Assist with outreach campaigns for client and hiring pipelines",
            "Help maintain the firm's website and marketing collateral",
            "Research market trends in US tax and accounting services for content ideas",
            "Support basic reporting on campaign performance",
        ],
        requirements: [
            "Pursuing or recently completed a degree in marketing, communications, or business",
            "Comfortable writing for LinkedIn and other professional platforms",
            "Basic familiarity with Canva, LinkedIn, or similar tools",
            "Strong written English",
        ],
        screeningQuestions: [
            "Share any experience writing for LinkedIn or other professional/social platforms (links welcome).",
            "Which tools are you comfortable with (Canva, LinkedIn, scheduling/analytics tools)?",
            "Why do you want to work in marketing for a US-facing tax & accounting firm?",
            "Are you available full-time, on-site in Nashik (2 PM – 11 PM)?",
        ],
    },
];

/** Look up a single posting by its slug. */
export function getJobBySlug(slug: string): JobPosting | undefined {
    return jobs.find((job) => job.slug === slug);
}
