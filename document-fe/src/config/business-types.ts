import type { BusinessTypeValue } from "@/lib/api/schemas/auth";

export type BusinessTypeOption = {
  value: BusinessTypeValue;
  label: string;
  hint: string;
  emoji: string;
};

/**
 * First-tenant industry selection. Stored on the organization; used for context only.
 * Product features (templates, requests, portal) are the same for every option.
 */
export const BUSINESS_TYPE_OPTIONS: readonly BusinessTypeOption[] = [
  {
    value: "mortgage_finance",
    label: "Mortgage & Finance Broker",
    hint: "Home loans, refinancing, and asset finance.",
    emoji: "🏠",
  },
  {
    value: "accounting_tax",
    label: "Accounting & Tax Firm",
    hint: "BAS, tax returns, and bookkeeping.",
    emoji: "📊",
  },
  {
    value: "legal_conveyancing",
    label: "Legal & Conveyancing",
    hint: "Property settlements, contracts, and client verification.",
    emoji: "⚖️",
  },
  {
    value: "migration_visa",
    label: "Migration & Visa Services",
    hint: "Visa applications, identity, and evidence packs.",
    emoji: "✈️",
  },
  {
    value: "other",
    label: "Other (Custom Setup)",
    hint: "Start with a clean slate; configure templates yourself.",
    emoji: "✨",
  },
] as const;
