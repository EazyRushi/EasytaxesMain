// Side-panel topic for each basics guide (theme A has five topics; the files have two categories).
import type { BlogTopic } from "../../shared/blog";

export const BASICS_TOPICS: Record<string, BlogTopic> = {
  fbar: "international-tax", "first-year-h1b-tax-return": "international-tax", "foreign-earned-income-exclusion": "international-tax",
  "form-3520-foreign-gifts": "international-tax", "form-5472-foreign-owned-llc": "international-tax", "form-8938-fatca": "international-tax",
  "indian-income-us-tax-return": "international-tax", "itin-h4-spouse": "international-tax", "llc-or-c-corporation": "international-tax",
  "nre-nro-fcnr-us-tax": "international-tax", "pfic-indian-mutual-funds": "international-tax", "section-89a-401k-ira-india": "international-tax",
  "sell-property-india-us-tax": "international-tax", "streamlined-filing-procedures": "international-tax", "us-llc-from-india": "international-tax",
  "us-tax-residency": "international-tax",
  "bookkeeping-basics": "business-tax", "business-tax-deadlines": "business-tax", "delaware-franchise-tax": "business-tax",
  "foreign-qualification": "business-tax", "fractional-cfo": "business-tax", "home-office-vehicle-deduction": "business-tax",
  "how-llcs-are-taxed": "business-tax", "qbi-deduction": "business-tax", "rd-tax-credit-section-174": "business-tax",
  "s-corp-election": "business-tax", "small-business-tax-deductions": "business-tax",
  "1099-nec-rules": "payroll-sales-tax", "contractor-or-employee": "payroll-sales-tax", "payroll-taxes-for-employers": "payroll-sales-tax",
  "sales-tax-nexus": "payroll-sales-tax",
  "crypto-taxes": "personal-tax", "irs-notice-cp2000": "personal-tax", "quarterly-estimated-taxes": "personal-tax",
  "rental-property-taxes": "personal-tax", "self-employment-tax": "personal-tax", "standard-vs-itemized-deductions": "personal-tax",
  "stock-options-rsu-tax": "personal-tax", "tax-extension-late-penalties": "personal-tax",
  "audit-review-compilation": "audit-soc2", "soc-2-type-1-vs-type-2": "audit-soc2",
};
