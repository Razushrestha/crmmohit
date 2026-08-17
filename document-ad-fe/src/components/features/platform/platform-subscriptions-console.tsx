"use client";

import * as React from "react";
import {
  Check,
  Loader2,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { PlatformKpiCard } from "@/components/features/platform/platform-kpi-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { http } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import type {
  BillingPlanSubscriptionUsage,
  PlatformSubscriptionsOverview,
} from "@/lib/api/schemas/platform";

type Plan = PlatformSubscriptionsOverview["plan_catalog"][number];
type CouponDiscountType = "flat" | "percentage";
type CouponScopeType = "all" | "business_type" | "business";
type CouponStatus = "active" | "inactive";
type Coupon = {
  id: string;
  code: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  expires_at: string | null;
  usage_limit: number | null;
  per_user_limit: number | null;
  scope_type: CouponScopeType;
  scope_value: string | null;
  status: CouponStatus;
  usage_count: number;
  created_at: string | null;
  updated_at: string | null;
};
type BusinessOption = {
  id: string;
  name: string;
  business_type: string;
};

const SUBSCRIPTION_TABS = ["plans", "subscriptions", "invoices", "coupons", "forecast"] as const;

function sortPlansByPrice(list: Plan[]): Plan[] {
  return [...list].sort((a, b) => a.monthly_price_cents - b.monthly_price_cents);
}

const FORECAST_GROWTH_RATES = [0, 0.08, 0.15] as const;
const STANDARD_PLAN_FEATURES = [
  "Unlimited users",
  "Unlimited documents",
  "50 GB storage",
  "AI extraction",
  "Custom workflows",
  "Priority support",
  "Dedicated CSM / onboarding",
] as const;

function toCurrency(cents: number): string {
  return (cents / 100).toLocaleString("en-AU", {
    style: "currency",
    currency: "AUD",
  });
}

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function statusTone(status: Plan["status"]): "success" | "secondary" | "destructive" {
  if (status === "active") return "success";
  if (status === "archived") return "destructive";
  return "secondary";
}

function inferTier(plan: Plan): "starter" | "growth" | "enterprise" {
  const name = plan.name.toLowerCase();
  if (name.includes("enterprise") || name.includes("custom")) return "enterprise";
  if (name.includes("growth") || name.includes("pro")) return "growth";
  if (name.includes("starter") || name.includes("basic")) return "starter";
  if (plan.max_users === null || plan.max_documents === null) return "enterprise";
  if ((plan.max_users ?? 0) <= 3) return "starter";
  if ((plan.max_users ?? 0) <= 15) return "growth";
  return "enterprise";
}

function annualPriceWithDiscount(monthlyPriceCents: number): string {
  const discounted = Math.round(monthlyPriceCents * 12 * 0.8);
  return toCurrency(discounted);
}

function idealFor(plan: Plan): string {
  const tier = inferTier(plan);
  if (tier === "starter") return "Ideal for solo operators and small teams getting started.";
  if (tier === "growth") return "Ideal for scaling teams with heavier document throughput.";
  return "Ideal for enterprise operations with custom workflows and governance.";
}

function planInclusions(plan: Plan): Array<{ label: string; included: boolean }> {
  const selected = new Set(plan.features ?? []);
  const standardRows = STANDARD_PLAN_FEATURES.map((feature) => ({
    label: feature,
    included: selected.has(feature),
  }));
  const customRows = (plan.features ?? [])
    .filter((feature) => !STANDARD_PLAN_FEATURES.includes(feature as (typeof STANDARD_PLAN_FEATURES)[number]))
    .slice(0, 3)
    .map((feature) => ({ label: feature, included: true }));
  return [...standardRows, ...customRows];
}

function isCouponExpired(coupon: Coupon): boolean {
  if (!coupon.expires_at) return false;
  const expiry = Date.parse(coupon.expires_at);
  if (!Number.isFinite(expiry)) return false;
  return expiry < Date.now();
}

function couponCurrentStatus(coupon: Coupon): "active" | "inactive" | "expired" {
  if (coupon.status !== "active") return "inactive";
  if (isCouponExpired(coupon)) return "expired";
  return "active";
}

export function PlatformSubscriptionsConsole({
  data,
  canManagePlans = false,
  initialTab,
  highlightPlanId,
}: {
  data: PlatformSubscriptionsOverview;
  canManagePlans?: boolean;
  initialTab?: string;
  highlightPlanId?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState("plans");
  const [plans, setPlans] = React.useState<Plan[]>(data.plan_catalog ?? []);
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [draft, setDraft] = React.useState({
    id: "",
    name: "",
    description: "",
    monthly_price: "99",
    max_users: "",
    max_documents: "",
    status: "active" as "active" | "draft" | "archived",
    selected_features: [...STANDARD_PLAN_FEATURES] as string[],
    custom_features: "",
  });
  const [coupons, setCoupons] = React.useState<Coupon[]>([]);
  const [couponsLoading, setCouponsLoading] = React.useState(false);
  const [couponOpen, setCouponOpen] = React.useState(false);
  const [couponSaving, setCouponSaving] = React.useState(false);
  const [editingCouponId, setEditingCouponId] = React.useState<string | null>(null);
  const [couponDraft, setCouponDraft] = React.useState({
    id: "",
    code: "",
    discount_type: "percentage" as CouponDiscountType,
    discount_value: "10",
    expires_at: "",
    usage_limit: "",
    per_user_limit: "",
    scope_type: "all" as CouponScopeType,
    scope_value: "",
    status: "active" as CouponStatus,
    usage_count: 0,
    scope_business_type: "",
  });
  const [previewCode, setPreviewCode] = React.useState("");
  const [previewAmount, setPreviewAmount] = React.useState("199");
  const [previewUserUses, setPreviewUserUses] = React.useState("0");
  const [businesses, setBusinesses] = React.useState<BusinessOption[]>([]);
  const [businessTypes, setBusinessTypes] = React.useState<string[]>([]);

  const [deleteTarget, setDeleteTarget] = React.useState<Plan | null>(null);
  const [deleteUsage, setDeleteUsage] = React.useState<BillingPlanSubscriptionUsage | null>(null);
  const [deleteCheckLoading, setDeleteCheckLoading] = React.useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [deleteBlockedOpen, setDeleteBlockedOpen] = React.useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = React.useState(false);
  const [archiveSubmitting, setArchiveSubmitting] = React.useState(false);

  const outstandingCents = data.statuses
    .filter((status) => status.status === "past_due")
    .reduce((sum, row) => sum + row.mrr_cents, 0);
  const activeTenantCount = data.statuses
    .filter((status) => status.status === "active")
    .reduce((sum, row) => sum + row.tenants, 0);
  const trialingTenantCount = data.statuses
    .filter((status) => status.status === "trialing")
    .reduce((sum, row) => sum + row.tenants, 0);

  const invoiceProjection = React.useMemo(() => {
    const projectedIssued = data.total_mrr_cents + Math.round(data.total_mrr_cents * 0.18);
    const projectedCollected = projectedIssued - outstandingCents;
    const collectionRate =
      projectedIssued > 0 ? (projectedCollected / projectedIssued) * 100 : 100;
    return {
      projectedIssued,
      projectedCollected,
      collectionRate,
      overdue0to30: Math.round(outstandingCents * 0.62),
      overdue31to60: Math.round(outstandingCents * 0.26),
      overdue61plus: Math.round(outstandingCents * 0.12),
    };
  }, [data.total_mrr_cents, outstandingCents]);

  const forecastRows = React.useMemo(() => {
    return FORECAST_GROWTH_RATES.map((rate) => {
      const monthly = Math.round(data.total_mrr_cents * (1 + rate));
      return {
        rate,
        monthly,
        annual: monthly * 12,
      };
    });
  }, [data.total_mrr_cents]);

  const loadCoupons = React.useCallback(async () => {
    setCouponsLoading(true);
    try {
      const response = await http<{ coupons: Coupon[] }>("/api/platform/coupon-codes");
      setCoupons(response.coupons ?? []);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not load discount codes.");
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (tab === "coupons") {
      const timer = window.setTimeout(() => {
        void loadCoupons();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [tab, loadCoupons]);

  React.useEffect(() => {
    if (!initialTab) return;
    if (SUBSCRIPTION_TABS.includes(initialTab as (typeof SUBSCRIPTION_TABS)[number])) {
      setTab(initialTab);
    }
  }, [initialTab]);

  React.useEffect(() => {
    if (!highlightPlanId || tab !== "subscriptions") return;
    const timer = window.setTimeout(() => {
      const safe =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(highlightPlanId)
          : highlightPlanId.replace(/[^a-zA-Z0-9_-]/g, "");
      document.querySelector(`[data-plan-row="${safe}"]`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [highlightPlanId, tab]);

  const openCreate = () => {
    setEditingId(null);
    setDraft({
      id: "",
      name: "",
      description: "",
      monthly_price: "99",
      max_users: "",
      max_documents: "",
      status: "active",
      selected_features: [...STANDARD_PLAN_FEATURES],
      custom_features: "",
    });
    setOpen(true);
  };

  const openEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setDraft({
      id: plan.id,
      name: plan.name,
      description: plan.description ?? "",
      monthly_price: String(Math.round(plan.monthly_price_cents / 100)),
      max_users: plan.max_users ? String(plan.max_users) : "",
      max_documents: plan.max_documents ? String(plan.max_documents) : "",
      status: plan.status,
      selected_features: (plan.features ?? []).filter((feature) =>
        STANDARD_PLAN_FEATURES.includes(feature as (typeof STANDARD_PLAN_FEATURES)[number]),
      ),
      custom_features: (plan.features ?? [])
        .filter(
          (feature) =>
            !STANDARD_PLAN_FEATURES.includes(feature as (typeof STANDARD_PLAN_FEATURES)[number]),
        )
        .join("\n"),
    });
    setOpen(true);
  };

  const persistPlans = async (nextPlans: Plan[]) => {
    setSaving(true);
    try {
      const response = await http<{ plans: Plan[] }>("/api/platform/subscription-plans", {
        method: "PATCH",
        body: { plans: nextPlans },
      });
      setPlans(response.plans);
      toast.success("Subscription plans updated.");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save plan changes.");
    } finally {
      setSaving(false);
    }
  };

  const beginDeletePlan = async (plan: Plan) => {
    if (!canManagePlans) return;
    setDeleteTarget(plan);
    setDeleteUsage(null);
    setDeleteCheckLoading(true);
    try {
      const usage = await http<BillingPlanSubscriptionUsage>(
        `/api/platform/subscription-plans/${encodeURIComponent(plan.id)}/subscription-usage`,
      );
      setDeleteUsage(usage);
      if (usage.can_delete) {
        setDeleteConfirmOpen(true);
      } else {
        setDeleteBlockedOpen(true);
      }
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Could not verify whether this plan can be deleted.",
      );
      setDeleteTarget(null);
    } finally {
      setDeleteCheckLoading(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    try {
      const response = await http<{ plans: Plan[] }>(
        `/api/platform/subscription-plans/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      );
      setPlans(sortPlansByPrice(response.plans));
      toast.success(`Plan “${deleteTarget.name}” was deleted.`);
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
      setDeleteUsage(null);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.code === "PLAN_IN_USE") {
        setDeleteConfirmOpen(false);
        setDeleteBlockedOpen(true);
        toast.error(error.message);
      } else {
        toast.error(error instanceof ApiError ? error.message : "Could not delete plan.");
      }
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const archiveBlockedPlan = async () => {
    if (!deleteTarget) return;
    setArchiveSubmitting(true);
    try {
      const response = await http<{ plans: Plan[] }>(
        `/api/platform/subscription-plans/${encodeURIComponent(deleteTarget.id)}/archive`,
        { method: "POST" },
      );
      setPlans(sortPlansByPrice(response.plans));
      toast.success(
        `Plan “${deleteTarget.name}” was archived and hidden from new subscriptions.`,
      );
      setDeleteBlockedOpen(false);
      setDeleteTarget(null);
      setDeleteUsage(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not archive plan.");
    } finally {
      setArchiveSubmitting(false);
    }
  };

  const saveDraft = async () => {
    const id = draft.id.trim() || slugify(draft.name);
    if (!id || !draft.name.trim()) {
      toast.error("Plan id/name is required.");
      return;
    }
    const monthly = Number.parseInt(draft.monthly_price, 10);
    if (!Number.isFinite(monthly) || monthly < 0) {
      toast.error("Monthly price must be a valid number.");
      return;
    }
    const next: Plan = {
      id,
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      monthly_price_cents: monthly * 100,
      max_users: draft.max_users.trim() ? Number.parseInt(draft.max_users, 10) : null,
      max_documents: draft.max_documents.trim()
        ? Number.parseInt(draft.max_documents, 10)
        : null,
      status: draft.status,
      features: Array.from(
        new Set([
          ...draft.selected_features,
          ...draft.custom_features
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean),
        ]),
      ),
    };

    const filtered = plans.filter((plan) => plan.id !== editingId);
    await persistPlans(
      [...filtered, next].sort((a, b) => a.monthly_price_cents - b.monthly_price_cents),
    );
  };

  const persistCoupons = async (nextCoupons: Coupon[]) => {
    setCouponSaving(true);
    try {
      const response = await http<{ coupons: Coupon[] }>("/api/platform/coupon-codes", {
        method: "PATCH",
        body: { coupons: nextCoupons },
      });
      setCoupons(response.coupons ?? []);
      setCouponOpen(false);
      toast.success("Discount codes updated.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not save discount code.");
    } finally {
      setCouponSaving(false);
    }
  };

  const openCreateCoupon = () => {
    setEditingCouponId(null);
    setCouponDraft({
      id: "",
      code: "",
      discount_type: "percentage",
      discount_value: "10",
      expires_at: "",
      usage_limit: "",
      per_user_limit: "",
      scope_type: "all",
      scope_value: "",
      status: "active",
      usage_count: 0,
      scope_business_type: "",
    });
    setCouponOpen(true);
  };

  const openEditCoupon = (coupon: Coupon) => {
    setEditingCouponId(coupon.id);
    setCouponDraft({
      id: coupon.id,
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value),
      expires_at: coupon.expires_at ? coupon.expires_at.slice(0, 10) : "",
      usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : "",
      per_user_limit: coupon.per_user_limit ? String(coupon.per_user_limit) : "",
      scope_type: coupon.scope_type,
      scope_value: coupon.scope_value ?? "",
      status: coupon.status,
      usage_count: coupon.usage_count,
      scope_business_type: "",
    });
    setCouponOpen(true);
  };

  React.useEffect(() => {
    if (!couponOpen) return;
    const timer = window.setTimeout(async () => {
      try {
        const response = await http<{ business_types: string[]; items: BusinessOption[] }>(
          "/api/platform/businesses/by-type",
        );
        setBusinessTypes(response.business_types ?? []);
        setBusinesses(response.items ?? []);
      } catch {
        setBusinessTypes([]);
        setBusinesses([]);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [couponOpen]);

  React.useEffect(() => {
    if (!couponOpen || couponDraft.scope_type !== "business") return;
    if (!couponDraft.scope_value) return;
    const matched = businesses.find((item) => item.id === couponDraft.scope_value);
    if (matched?.business_type) {
      const timer = window.setTimeout(() => {
        setCouponDraft((prev) =>
          prev.scope_business_type
            ? prev
            : { ...prev, scope_business_type: matched.business_type },
        );
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [couponOpen, couponDraft.scope_type, couponDraft.scope_value, businesses]);

  const saveCoupon = async () => {
    const rawCode = couponDraft.code.trim().toUpperCase();
    if (!rawCode) {
      toast.error("Code name is required.");
      return;
    }
    const discountValue = Number.parseFloat(couponDraft.discount_value);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      toast.error("Discount value must be greater than 0.");
      return;
    }
    if (couponDraft.discount_type === "percentage" && (discountValue < 1 || discountValue > 100)) {
      toast.error("Percentage discount must be between 1 and 100.");
      return;
    }
    const duplicate = coupons.find(
      (coupon) => coupon.code.toUpperCase() === rawCode && coupon.id !== editingCouponId,
    );
    if (duplicate) {
      toast.error("Discount code must be unique.");
      return;
    }

    const previous = coupons.find((coupon) => coupon.id === editingCouponId);
    if (
      previous &&
      previous.usage_count > 0 &&
      (previous.discount_type !== couponDraft.discount_type ||
        Number(previous.discount_value) !== Number(discountValue))
    ) {
      const confirmed = window.confirm(
        "This code has already been used. Changing discount type/value may cause reporting inconsistencies. Continue?",
      );
      if (!confirmed) return;
    }

    const nextCoupon: Coupon = {
      id: couponDraft.id.trim() || slugify(rawCode),
      code: rawCode,
      discount_type: couponDraft.discount_type,
      discount_value: discountValue,
      expires_at: couponDraft.expires_at ? new Date(couponDraft.expires_at).toISOString() : null,
      usage_limit: couponDraft.usage_limit.trim()
        ? Number.parseInt(couponDraft.usage_limit, 10)
        : null,
      per_user_limit: couponDraft.per_user_limit.trim()
        ? Number.parseInt(couponDraft.per_user_limit, 10)
        : null,
      scope_type: couponDraft.scope_type,
      scope_value:
        couponDraft.scope_type === "all"
          ? null
          : couponDraft.scope_type === "business"
            ? couponDraft.scope_value || null
            : couponDraft.scope_value.trim() || null,
      status: couponDraft.status,
      usage_count: previous?.usage_count ?? couponDraft.usage_count ?? 0,
      created_at: previous?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const filtered = coupons.filter((coupon) => coupon.id !== editingCouponId);
    await persistCoupons(
      [...filtered, nextCoupon].sort((a, b) => a.code.localeCompare(b.code)),
    );
  };

  const deactivateCoupon = async (coupon: Coupon) => {
    await persistCoupons(
      coupons.map((row) =>
        row.id === coupon.id ? { ...row, status: "inactive", updated_at: new Date().toISOString() } : row,
      ),
    );
  };

  const deleteCoupon = async (coupon: Coupon) => {
    if (coupon.usage_count > 0) {
      toast.error("Used codes cannot be deleted. Deactivate instead.");
      return;
    }
    await persistCoupons(coupons.filter((row) => row.id !== coupon.id));
  };

  const activeCampaignCount = coupons.filter(
    (coupon) => couponCurrentStatus(coupon) === "active",
  ).length;
  const estimatedDiscountImpactCents = coupons.reduce((sum, coupon) => {
    const usage = Math.max(0, coupon.usage_count);
    if (coupon.discount_type === "flat") {
      return sum + Math.round(coupon.discount_value * 100 * usage);
    }
    return sum + Math.round((coupon.discount_value / 100) * 10000 * usage);
  }, 0);

  const previewResult = React.useMemo(() => {
    const amount = Number.parseFloat(previewAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: "Enter a valid transaction amount.", discount: 0, final: 0 };
    }
    const coupon = coupons.find((row) => row.code.toUpperCase() === previewCode.trim().toUpperCase());
    if (!coupon) {
      return { ok: false, message: "Code not found.", discount: 0, final: amount };
    }
    if (coupon.status !== "active") {
      return { ok: false, message: "Code is inactive.", discount: 0, final: amount };
    }
    if (isCouponExpired(coupon)) {
      return { ok: false, message: "Code expired.", discount: 0, final: amount };
    }
    if (coupon.usage_limit !== null && coupon.usage_count >= coupon.usage_limit) {
      return { ok: false, message: "Usage limit reached.", discount: 0, final: amount };
    }
    const userUses = Number.parseInt(previewUserUses, 10);
    if (
      coupon.per_user_limit !== null &&
      Number.isFinite(userUses) &&
      userUses >= coupon.per_user_limit
    ) {
      return { ok: false, message: "Per-user limit reached.", discount: 0, final: amount };
    }

    let discount = 0;
    if (coupon.discount_type === "percentage") {
      discount = (amount * coupon.discount_value) / 100;
    } else {
      discount = coupon.discount_value;
      if (discount > amount) {
        return {
          ok: false,
          message: "Flat discount exceeds total transaction amount.",
          discount: 0,
          final: amount,
        };
      }
    }
    const final = Math.max(0, amount - discount);
    return { ok: true, message: "Code valid.", discount, final };
  }, [coupons, previewAmount, previewCode, previewUserUses]);

  return (
    <div className="space-y-4">
      <Card className="border-slate-200/80 bg-gradient-to-r from-violet-50 via-white to-blue-50">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-sm font-medium">Billing currency standard</p>
            <p className="text-muted-foreground text-sm">
              All plan and revenue values in this console are shown in AUD.
            </p>
          </div>
          <Badge variant="info">Currency: AUD</Badge>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PlatformKpiCard
          title="MRR (AUD)"
          value={toCurrency(data.total_mrr_cents)}
          trend={{ value: `${activeTenantCount} active tenants`, tone: "positive" }}
        />
        <PlatformKpiCard
          title="ARR run-rate (AUD)"
          value={toCurrency(data.total_arr_cents)}
          trend={{ value: "Annualized from current MRR", tone: "positive" }}
        />
        <PlatformKpiCard
          title="Projected collected"
          value={toCurrency(invoiceProjection.projectedCollected)}
          trend={{ value: `${invoiceProjection.collectionRate.toFixed(1)}% collection rate`, tone: "positive" }}
        />
        <PlatformKpiCard
          title="Outstanding"
          value={toCurrency(outstandingCents)}
          trend={{ value: `${trialingTenantCount} trialing tenants`, tone: "negative" }}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="plans">Plans</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="coupons">Coupons</TabsTrigger>
          <TabsTrigger value="forecast">Forecast</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan, idx) => (
              <Card key={plan.id} className={idx === 1 ? "border-primary shadow-sm" : undefined}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">{plan.name}</CardTitle>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {idx === 1 && plans.length > 1 ? <Badge>Most popular</Badge> : null}
                      <Badge variant={statusTone(plan.status)}>{plan.status}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-3xl font-semibold">
                    {toCurrency(plan.monthly_price_cents)}
                    <span className="text-muted-foreground ml-1 text-base font-normal">/mo</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    or {annualPriceWithDiscount(plan.monthly_price_cents)}/year (20% off)
                  </p>
                  <p className="text-muted-foreground text-sm">{idealFor(plan)}</p>
                  <ul className="space-y-1.5 text-sm">
                    {planInclusions(plan).map((row) => (
                      <li
                        key={`${plan.id}-${row.label}`}
                        className={`flex items-start gap-2 ${row.included ? "text-slate-700" : "text-slate-400"}`}
                      >
                        {row.included ? (
                          <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Minus className="mt-0.5 size-4 shrink-0 text-slate-300" />
                        )}
                        <span>{row.label}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-2">
                    <Button
                      variant={idx === 1 ? "default" : "outline"}
                      className="w-full"
                      onClick={() => openEdit(plan)}
                    >
                      Edit plan
                    </Button>
                    {canManagePlans ? (
                      <Button
                        variant="outline"
                        className="w-full gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={deleteCheckLoading && deleteTarget?.id === plan.id}
                        onClick={() => void beginDeletePlan(plan)}
                      >
                        {deleteCheckLoading && deleteTarget?.id === plan.id ? (
                          <>
                            <Loader2 className="size-4 animate-spin" aria-hidden />
                            Checking…
                          </>
                        ) : (
                          <>
                            <Trash2 className="size-4" aria-hidden />
                            Delete plan
                          </>
                        )}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
            <Card className="border-dashed md:col-span-2 xl:col-span-1">
              <CardContent className="flex h-full min-h-[250px] flex-col items-center justify-center gap-2 text-center">
                <Plus className="size-7 text-slate-500" />
                <p className="font-medium">Create plan</p>
                <p className="text-muted-foreground text-xs">
                  Add custom pricing tiers with limits and feature bundles.
                </p>
                <Button variant="outline" size="sm" onClick={openCreate}>
                  <Plus className="size-4" />
                  New plan
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Plan catalog details</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Price (AUD/mo)</TableHead>
                    <TableHead>User cap</TableHead>
                    <TableHead>Document cap</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{plan.name}</p>
                          <p className="text-muted-foreground text-xs">{plan.id}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusTone(plan.status)}>{plan.status}</Badge>
                      </TableCell>
                      <TableCell>{toCurrency(plan.monthly_price_cents)}</TableCell>
                      <TableCell>{plan.max_users ?? "Flexible"}</TableCell>
                      <TableCell>{plan.max_documents ?? "Flexible"}</TableCell>
                      <TableCell>{(plan.features ?? []).slice(0, 2).join(", ") || "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => openEdit(plan)}>
                            Edit
                          </Button>
                          {canManagePlans ? (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              disabled={deleteCheckLoading && deleteTarget?.id === plan.id}
                              onClick={() => void beginDeletePlan(plan)}
                            >
                              {deleteCheckLoading && deleteTarget?.id === plan.id ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden />
                              ) : (
                                "Delete"
                              )}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Subscription status mix</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Status</TableHead>
                      <TableHead>Tenants</TableHead>
                      <TableHead>MRR (AUD)</TableHead>
                      <TableHead>MRR Share</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.statuses.map((row) => {
                      const pct =
                        data.total_mrr_cents > 0
                          ? (row.mrr_cents / data.total_mrr_cents) * 100
                          : 0;
                      return (
                        <TableRow key={row.status}>
                          <TableCell className="font-medium">{row.status}</TableCell>
                          <TableCell>{row.tenants}</TableCell>
                          <TableCell>{toCurrency(row.mrr_cents)}</TableCell>
                          <TableCell>{pct.toFixed(1)}%</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Plan performance</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Plan</TableHead>
                      <TableHead>Tenants</TableHead>
                      <TableHead>MRR (AUD)</TableHead>
                      <TableHead>Avg ARPA</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.plans.map((row) => (
                      <TableRow
                        key={row.plan}
                        data-plan-row={row.plan}
                        className={
                          highlightPlanId === row.plan ? "bg-primary/5 ring-primary/20 ring-2" : undefined
                        }
                      >
                        <TableCell className="font-medium">{row.plan}</TableCell>
                        <TableCell>{row.tenants}</TableCell>
                        <TableCell>{toCurrency(row.mrr_cents)}</TableCell>
                        <TableCell>
                          {toCurrency(Math.round(row.mrr_cents / Math.max(1, row.tenants)))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Issued this cycle</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {toCurrency(invoiceProjection.projectedIssued)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Collected</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {toCurrency(invoiceProjection.projectedCollected)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Outstanding</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold text-red-600">
                {toCurrency(outstandingCents)}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Aging buckets (AUD)</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bucket</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>0-30 days overdue</TableCell>
                    <TableCell>{toCurrency(invoiceProjection.overdue0to30)}</TableCell>
                    <TableCell>Automated reminders</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>31-60 days overdue</TableCell>
                    <TableCell>{toCurrency(invoiceProjection.overdue31to60)}</TableCell>
                    <TableCell>Manual follow-up queue</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>61+ days overdue</TableCell>
                    <TableCell>{toCurrency(invoiceProjection.overdue61plus)}</TableCell>
                    <TableCell>Escalated collection workflow</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="text-muted-foreground mt-3 text-xs">
                Billing detail is currently modeled from subscription snapshot data; direct invoice provider sync can be layered into this view.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="coupons" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Active campaigns</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">{activeCampaignCount}</CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Estimated discount impact</CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">
                {toCurrency(estimatedDiscountImpactCents)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Next milestone</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-2 text-sm">
                {couponsLoading ? <Loader2 className="size-4 animate-spin text-violet-600" /> : null}
                Checkout provider validation
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Discount code management</CardTitle>
                <Button size="sm" onClick={openCreateCoupon}>
                  <Plus className="size-4" />
                  New discount code
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell className="font-medium">{coupon.code}</TableCell>
                      <TableCell>
                        {coupon.discount_type === "flat" ? "Flat amount" : "Percentage"}
                      </TableCell>
                      <TableCell>
                        {coupon.discount_type === "flat"
                          ? `${coupon.discount_value.toFixed(2)} AUD`
                          : `${coupon.discount_value}%`}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            couponCurrentStatus(coupon) === "active"
                              ? "success"
                              : couponCurrentStatus(coupon) === "expired"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {couponCurrentStatus(coupon)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {coupon.expires_at
                          ? new Date(coupon.expires_at).toLocaleDateString()
                          : "No expiry"}
                      </TableCell>
                      <TableCell>
                        {coupon.usage_count}
                        {coupon.usage_limit ? ` / ${coupon.usage_limit}` : ""}
                      </TableCell>
                      <TableCell>
                        {coupon.scope_type === "all"
                          ? "All businesses"
                          : `${coupon.scope_type}: ${coupon.scope_value ?? "-"}`}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => openEditCoupon(coupon)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void deactivateCoupon(coupon)}
                          >
                            Deactivate
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void deleteCoupon(coupon)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {coupons.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-muted-foreground text-center text-sm">
                        No discount codes created yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Discount preview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 md:grid-cols-3">
                <Input
                  placeholder="Enter code (e.g., SAVE10)"
                  value={previewCode}
                  onChange={(event) => setPreviewCode(event.target.value.toUpperCase())}
                />
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Transaction amount (AUD)"
                  value={previewAmount}
                  onChange={(event) => setPreviewAmount(event.target.value)}
                />
                <Input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="User usage count"
                  value={previewUserUses}
                  onChange={(event) => setPreviewUserUses(event.target.value)}
                />
              </div>
              <div className="rounded-md border p-3 text-sm">
                <p className={previewResult.ok ? "text-emerald-700" : "text-rose-700"}>
                  {previewResult.message}
                </p>
                <p className="text-muted-foreground mt-1">
                  Discount: {previewResult.discount.toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                </p>
                <p className="font-medium">
                  Final payable: {previewResult.final.toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="forecast" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">12-month scenario forecast (AUD)</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Scenario</TableHead>
                    <TableHead>Assumed growth</TableHead>
                    <TableHead>Projected MRR</TableHead>
                    <TableHead>Projected ARR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {forecastRows.map((row, index) => (
                    <TableRow key={row.rate}>
                      <TableCell className="font-medium">
                        {index === 0 ? "Base" : index === 1 ? "Moderate" : "Aggressive"}
                      </TableCell>
                      <TableCell>{(row.rate * 100).toFixed(0)}%</TableCell>
                      <TableCell>{toCurrency(row.monthly)}</TableCell>
                      <TableCell>{toCurrency(row.annual)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit plan" : "Create plan"}</DialogTitle>
            <DialogDescription>
              Update AUD pricing, limits, and feature entitlements.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Plan name"
              value={draft.name}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, name: event.target.value }))
              }
            />
            <Textarea
              rows={2}
              placeholder="Description"
              value={draft.description}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, description: event.target.value }))
              }
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                placeholder="Monthly price (AUD)"
                type="number"
                min={0}
                value={draft.monthly_price}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, monthly_price: event.target.value }))
                }
              />
              <Input
                placeholder="Max users"
                type="number"
                min={1}
                value={draft.max_users}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, max_users: event.target.value }))
                }
              />
              <Input
                placeholder="Max docs/mo"
                type="number"
                min={1}
                value={draft.max_documents}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, max_documents: event.target.value }))
                }
              />
            </div>
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">Standard plan inclusions</p>
              <div className="grid gap-1">
                {STANDARD_PLAN_FEATURES.map((feature) => (
                  <label key={feature} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.selected_features.includes(feature)}
                      onChange={(event) =>
                        setDraft((prev) => ({
                          ...prev,
                          selected_features: event.target.checked
                            ? Array.from(new Set([...prev.selected_features, feature]))
                            : prev.selected_features.filter((item) => item !== feature),
                        }))
                      }
                    />
                    {feature}
                  </label>
                ))}
              </div>
            </div>
            <Textarea
              rows={3}
              placeholder="Additional custom features (one per line)"
              value={draft.custom_features}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, custom_features: event.target.value }))
              }
            />
            <select
              value={draft.status}
              onChange={(event) =>
                setDraft((prev) => ({
                  ...prev,
                  status: event.target.value as Plan["status"],
                }))
              }
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div>
              {canManagePlans && editingId ? (
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={saving || deleteCheckLoading}
                  onClick={() => {
                    const plan = plans.find((p) => p.id === editingId);
                    if (!plan) return;
                    setOpen(false);
                    void beginDeletePlan(plan);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Delete plan
                </Button>
              ) : null}
            </div>
            <div className="flex w-full justify-end gap-2 sm:w-auto">
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={() => void saveDraft()}>
                {saving ? "Saving..." : "Save plan"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteConfirmOpen}
        onOpenChange={(next) => {
          setDeleteConfirmOpen(next);
          if (!next) {
            setDeleteTarget(null);
            setDeleteUsage(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete plan</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="text-foreground font-medium">{deleteTarget?.name}</span>? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button variant="ghost" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteSubmitting}
              onClick={() => void confirmDeletePlan()}
            >
              {deleteSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Deleting…
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteBlockedOpen}
        onOpenChange={(next) => {
          setDeleteBlockedOpen(next);
          if (!next) {
            setDeleteTarget(null);
            setDeleteUsage(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cannot delete plan</DialogTitle>
            <DialogDescription>
              This plan is currently assigned to{" "}
              <span className="text-foreground font-semibold">
                {deleteUsage?.blocking_subscription_count ?? "—"}
              </span>{" "}
              active subscription(s). Move or cancel those subscriptions before deleting the plan.
            </DialogDescription>
          </DialogHeader>
          <div className="text-muted-foreground space-y-2 text-sm">
            <p>
              You can archive the plan instead: it stays available for existing subscribers but cannot be selected
              for new subscriptions.
            </p>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={() => setDeleteBlockedOpen(false)}>
              Cancel
            </Button>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button variant="outline" asChild>
                <Link
                  href={`/subscriptions?tab=subscriptions&plan=${encodeURIComponent(deleteTarget?.id ?? "")}`}
                  onClick={() => setDeleteBlockedOpen(false)}
                >
                  View subscriptions
                </Link>
              </Button>
              <Button disabled={archiveSubmitting} onClick={() => void archiveBlockedPlan()}>
                {archiveSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Archiving…
                  </>
                ) : (
                  "Archive plan"
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={couponOpen} onOpenChange={setCouponOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingCouponId ? "Edit discount code" : "Create discount code"}</DialogTitle>
            <DialogDescription>
              Configure unique code, limits, scope, and activation status.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-2 md:grid-cols-2">
              <Input
                placeholder="Code name (e.g., WELCOME20)"
                value={couponDraft.code}
                onChange={(event) =>
                  setCouponDraft((prev) => ({
                    ...prev,
                    code: event.target.value.toUpperCase().replace(/\s+/g, ""),
                  }))
                }
              />
              <select
                value={couponDraft.status}
                onChange={(event) =>
                  setCouponDraft((prev) => ({ ...prev, status: event.target.value as CouponStatus }))
                }
                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              <select
                value={couponDraft.discount_type}
                disabled={couponDraft.usage_count > 0}
                onChange={(event) =>
                  setCouponDraft((prev) => ({
                    ...prev,
                    discount_type: event.target.value as CouponDiscountType,
                  }))
                }
                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              >
                <option value="flat">Flat amount (AUD)</option>
                <option value="percentage">Percentage (%)</option>
              </select>
              <Input
                type="number"
                min={couponDraft.discount_type === "percentage" ? 1 : 0.01}
                max={couponDraft.discount_type === "percentage" ? 100 : undefined}
                step={couponDraft.discount_type === "percentage" ? 1 : 0.01}
                placeholder={couponDraft.discount_type === "percentage" ? "1-100" : "Amount in AUD"}
                disabled={couponDraft.usage_count > 0}
                value={couponDraft.discount_value}
                onChange={(event) =>
                  setCouponDraft((prev) => ({ ...prev, discount_value: event.target.value }))
                }
              />
            </div>

            {couponDraft.usage_count > 0 ? (
              <p className="text-muted-foreground text-xs">
                Discount type/value edits are restricted after usage. Confirmation required to proceed.
              </p>
            ) : null}

            <div className="grid gap-2 md:grid-cols-3">
              <Input
                type="date"
                value={couponDraft.expires_at}
                onChange={(event) =>
                  setCouponDraft((prev) => ({ ...prev, expires_at: event.target.value }))
                }
              />
              <Input
                type="number"
                min={1}
                placeholder="Usage limit (optional)"
                value={couponDraft.usage_limit}
                onChange={(event) =>
                  setCouponDraft((prev) => ({ ...prev, usage_limit: event.target.value }))
                }
              />
              <Input
                type="number"
                min={1}
                placeholder="Per-user limit (optional)"
                value={couponDraft.per_user_limit}
                onChange={(event) =>
                  setCouponDraft((prev) => ({ ...prev, per_user_limit: event.target.value }))
                }
              />
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              <select
                value={couponDraft.scope_type}
                onChange={(event) =>
                  setCouponDraft((prev) => ({
                    ...prev,
                    scope_type: event.target.value as CouponScopeType,
                    scope_value: "",
                    scope_business_type: "",
                  }))
                }
                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
              >
                <option value="all">All businesses</option>
                <option value="business_type">Business type</option>
                <option value="business">Specific business</option>
              </select>
              {couponDraft.scope_type === "all" ? (
                <Input placeholder="Scope value (if not all)" value="" disabled />
              ) : couponDraft.scope_type === "business_type" ? (
                <select
                  value={couponDraft.scope_value}
                  onChange={(event) =>
                    setCouponDraft((prev) => ({ ...prev, scope_value: event.target.value }))
                  }
                  className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                >
                  <option value="">Select business type</option>
                  {businessTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={couponDraft.scope_business_type}
                    onChange={(event) =>
                      setCouponDraft((prev) => ({
                        ...prev,
                        scope_business_type: event.target.value,
                        scope_value: "",
                      }))
                    }
                    className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                  >
                    <option value="">Business type</option>
                    {businessTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  <select
                    value={couponDraft.scope_value}
                    onChange={(event) =>
                      setCouponDraft((prev) => ({ ...prev, scope_value: event.target.value }))
                    }
                    className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                  >
                    <option value="">Select business</option>
                    {businesses
                      .filter(
                        (item) =>
                          !couponDraft.scope_business_type ||
                          item.business_type === couponDraft.scope_business_type,
                      )
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCouponOpen(false)}>
              Cancel
            </Button>
            <Button disabled={couponSaving} onClick={() => void saveCoupon()}>
              {couponSaving ? "Saving..." : "Save code"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
