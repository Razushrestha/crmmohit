import {
  CheckCircle2,
  FileText,
  FolderKanban,
  LayoutTemplate,
  Plus,
  Rocket,
  Save,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BlueprintCreatePublishTemplateForm } from "@/components/features/platform/blueprint-create-publish-template-form";
import { CategoryPublishHighlight } from "@/components/features/platform/category-publish-highlight";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createDocumentBlueprintCategoryFormAction,
  createDocumentBlueprintDocumentFormAction,
  createDocumentBlueprintTemplateDocumentFormAction,
  deleteDocumentBlueprintCategoryFormAction,
  deleteDocumentBlueprintDocumentFormAction,
  deleteDocumentBlueprintTemplateDocumentFormAction,
  deleteDocumentBlueprintTemplateFormAction,
  publishDocumentBlueprintTemplateFormAction,
  updateDocumentBlueprintCategoryFormAction,
  updateDocumentBlueprintDocumentFormAction,
  updateDocumentBlueprintTemplateDocumentFormAction,
  updateDocumentBlueprintTemplateFormAction,
} from "@/lib/actions/platform";
import { platformApi } from "@/lib/api/platform.api";
import { getSession } from "@/lib/auth/session";
import { AppPermission, userHasPermission } from "@/lib/permissions";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TemplateEnginePage({ searchParams }: Props) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!userHasPermission(session.user, AppPermission.PlatformTenantsRead)) {
    redirect("/");
  }

  const canManage = userHasPermission(
    session.user,
    AppPermission.PlatformTenantsManage,
  );
  const query = (await searchParams) ?? {};
  const tabQuery = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const requestedBusiness = Array.isArray(query.business)
    ? query.business[0]
    : query.business;

  if (tabQuery === "business") {
    const qs =
      requestedBusiness !== undefined && requestedBusiness !== ""
        ? `?business=${encodeURIComponent(requestedBusiness)}`
        : "";
    redirect(`/templates/business${qs}`);
  }

  const activeTab =
    tabQuery === "documents"
      ? "documents"
      : tabQuery === "template"
        ? "template"
        : "category";

  const noticeRaw = Array.isArray(query.notice) ? query.notice[0] : query.notice;
  const categoryNotice =
    noticeRaw === "category_created" ||
    noticeRaw === "category_updated" ||
    noticeRaw === "category_published" ||
    noticeRaw === "category_deleted"
      ? noticeRaw
      : null;

  const publishedCategoryRaw = Array.isArray(query.published_category)
    ? query.published_category[0]
    : query.published_category;
  const publishedCategoryId =
    typeof publishedCategoryRaw === "string" && publishedCategoryRaw.length > 0
      ? publishedCategoryRaw
      : null;

  const documentNotice =
    noticeRaw === "document_created" ||
    noticeRaw === "document_updated" ||
    noticeRaw === "document_published" ||
    noticeRaw === "document_deleted"
      ? noticeRaw
      : null;

  const templateNotice =
    noticeRaw === "template_created" ||
    noticeRaw === "template_updated" ||
    noticeRaw === "template_published" ||
    noticeRaw === "template_deleted" ||
    noticeRaw === "template_cloned" ||
    noticeRaw === "template_document_created" ||
    noticeRaw === "template_document_updated" ||
    noticeRaw === "template_document_deleted"
      ? noticeRaw
      : null;

  const publishedTemplateRaw = Array.isArray(query.published_template)
    ? query.published_template[0]
    : query.published_template;
  const publishedTemplateId =
    typeof publishedTemplateRaw === "string" && publishedTemplateRaw.length > 0
      ? publishedTemplateRaw
      : null;

  const publishedDocumentRaw = Array.isArray(query.published_document)
    ? query.published_document[0]
    : query.published_document;
  const publishedDocumentId =
    typeof publishedDocumentRaw === "string" && publishedDocumentRaw.length > 0
      ? publishedDocumentRaw
      : null;

  const documentErrorRaw = Array.isArray(query.document_error)
    ? query.document_error[0]
    : query.document_error;
  let documentErrorMessage: string | null = null;
  if (typeof documentErrorRaw === "string" && documentErrorRaw.length > 0) {
    try {
      documentErrorMessage = decodeURIComponent(documentErrorRaw);
    } catch {
      documentErrorMessage = documentErrorRaw;
    }
  }

  const categoryErrorRaw = Array.isArray(query.category_error)
    ? query.category_error[0]
    : query.category_error;
  let categoryErrorMessage: string | null = null;
  if (typeof categoryErrorRaw === "string" && categoryErrorRaw.length > 0) {
    try {
      categoryErrorMessage = decodeURIComponent(categoryErrorRaw);
    } catch {
      categoryErrorMessage = categoryErrorRaw;
    }
  }

  const templateErrorRaw = Array.isArray(query.template_error)
    ? query.template_error[0]
    : query.template_error;
  let templateErrorMessage: string | null = null;
  if (typeof templateErrorRaw === "string" && templateErrorRaw.length > 0) {
    try {
      templateErrorMessage = decodeURIComponent(templateErrorRaw);
    } catch {
      templateErrorMessage = templateErrorRaw;
    }
  }

  const industries = await platformApi.listDocumentBlueprintIndustries(session.token);
  const selectedBusiness =
    industries.items.find((item) => item.key === requestedBusiness)?.key ??
    industries.items[0]?.key ??
    "";
  const hasBusinesses = selectedBusiness !== "";

  const [categoriesForSelectedBusiness, documentsForSelectedBusiness, templatesForSelectedBusiness] =
    await Promise.all([
      hasBusinesses
        ? platformApi.listDocumentBlueprintCategories(session.token, selectedBusiness)
        : Promise.resolve({ items: [] }),
      hasBusinesses
        ? platformApi.listDocumentBlueprintDocuments(session.token, selectedBusiness)
        : Promise.resolve({ items: [] }),
      hasBusinesses
        ? platformApi.listDocumentBlueprintTemplates(session.token, selectedBusiness)
        : Promise.resolve({ items: [] }),
    ]);

  const tabs = [
    {
      key: "category",
      label: "Category",
      href: `/templates?tab=category&business=${encodeURIComponent(selectedBusiness)}`,
      icon: FolderKanban,
    },
    {
      key: "documents",
      label: "Documents",
      href: `/templates?tab=documents&business=${encodeURIComponent(selectedBusiness)}`,
      icon: FileText,
    },
    {
      key: "template",
      label: "Template",
      href: `/templates?tab=template&business=${encodeURIComponent(selectedBusiness)}`,
      icon: LayoutTemplate,
    },
  ] as const;

  const selectedBusinessLabel =
    industries.items.find((item) => item.key === selectedBusiness)?.label ??
    "No business selected";

  return (
    <div className="space-y-5">
      <Card className="border-slate-200/80 bg-white/95 shadow-sm">
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold">
                Documents &amp; Categories Control Panel
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                Manage default categories, documents, and request templates for each business type. Register businesses in{" "}
                <Link
                  href="/templates/business"
                  className="text-brand-700 font-medium underline underline-offset-2"
                >
                  Business
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.key === activeTab;
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "border-brand-300 bg-brand-50 text-brand-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="size-4" aria-hidden />
                    {tab.label}
                  </Link>
                );
              })}
            </div>

            {hasBusinesses ? (
              <form className="flex flex-wrap items-center gap-2" action="/templates" method="get">
                <input type="hidden" name="tab" value={activeTab} />
                <label className="text-muted-foreground text-sm whitespace-nowrap" htmlFor="templates-business">
                  Business
                </label>
                <select
                  id="templates-business"
                  name="business"
                  defaultValue={selectedBusiness}
                  className="border-input bg-background h-9 min-w-[12rem] rounded-md border px-3 text-sm"
                >
                  {industries.items.map((industry) => (
                    <option key={industry.id} value={industry.key}>
                      {industry.label}
                    </option>
                  ))}
                </select>
                <Button variant="secondary" size="sm" type="submit">
                  Apply
                </Button>
              </form>
            ) : (
              <Badge variant="secondary" className="rounded-full px-3 py-1">
                No businesses yet
              </Badge>
            )}
          </div>

          {hasBusinesses ? (
            <p className="text-muted-foreground text-xs">
              Scope for categories, documents, and templates:{" "}
              <span className="text-foreground font-medium">{selectedBusinessLabel}</span>
            </p>
          ) : null}
        </CardContent>
      </Card>

      {!hasBusinesses ? (
        <Card>
          <CardContent className="text-muted-foreground space-y-3 py-10 text-center text-sm">
            <p>Add at least one business type before managing categories, documents, and templates.</p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/templates/business">Open Business registry</Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "category" && hasBusinesses ? (
        <div className="flex flex-col gap-4">
          {categoryNotice === "category_published" ? (
            <Alert className="animate-in fade-in zoom-in-95 slide-in-from-top-3 border-emerald-300 bg-emerald-50 text-emerald-950 duration-500">
              <CheckCircle2 className="text-emerald-600" aria-hidden />
              <AlertTitle>Published</AlertTitle>
              <AlertDescription className="text-emerald-900/90">
                This category is live — tenant admins and users can see it where scope applies.
              </AlertDescription>
            </Alert>
          ) : categoryNotice ? (
            <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950 duration-500 animate-in fade-in slide-in-from-top-2">
              <AlertDescription>
                {categoryNotice === "category_created"
                  ? "Category saved as a draft — use Publish below when it should appear for tenant admins and users."
                  : categoryNotice === "category_updated"
                    ? "Category updated."
                    : "Category deleted."}
              </AlertDescription>
            </Alert>
          ) : null}
          {categoryErrorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{categoryErrorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {!canManage ? (
            <Alert>
              <AlertDescription>
                You have read-only access. Creating or editing categories requires the{" "}
                <span className="font-medium">platform tenants manage</span> permission.
              </AlertDescription>
            </Alert>
          ) : null}

          {canManage ? (
            <Card className="border-brand-200/80 shadow-sm" id="create-category">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Create category</CardTitle>
                <p className="text-muted-foreground text-xs">
                  New categories start as <span className="text-foreground font-medium">drafts</span> (hidden from
                  tenants). After saving, open the row below and set <span className="font-medium">Publish</span> when
                  admins and users should see it. Scope controls which verticals receive it once published.
                </p>
              </CardHeader>
              <CardContent>
                <form
                  action={createDocumentBlueprintCategoryFormAction}
                  className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end"
                >
                  <input type="hidden" name="industry" value={selectedBusiness} />
                  <input type="hidden" name="redirect_tab" value="category" />
                  <input type="hidden" name="redirect_business" value={selectedBusiness} />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <label className="text-muted-foreground text-xs" htmlFor="new-category-name">
                      Name
                    </label>
                    <input
                      id="new-category-name"
                      name="name"
                      className="border-input h-9 w-full min-w-0 rounded-md border px-3 text-sm"
                      placeholder="Category name"
                      required
                    />
                  </div>
                  <div className="grid w-full gap-1 sm:w-36">
                    <label className="text-muted-foreground text-xs" htmlFor="new-category-status">
                      Status
                    </label>
                    <select
                      id="new-category-status"
                      name="status"
                      defaultValue="active"
                      className="border-input h-9 w-full rounded-md border px-3 text-sm"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <div className="grid w-full gap-1 lg:w-56">
                    <label className="text-muted-foreground text-xs" htmlFor="new-category-publish">
                      Tenant default
                    </label>
                    <select
                      id="new-category-publish"
                      name="published_to_all_businesses"
                      defaultValue="0"
                      className="border-input h-9 w-full rounded-md border px-3 text-sm"
                    >
                      <option value="0">This business type only</option>
                      <option value="1">All business types</option>
                    </select>
                  </div>
                  <Button type="submit" className="w-full shrink-0 lg:w-auto">
                    <Plus className="mr-1 size-4" aria-hidden />
                    Create category
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Categories</CardTitle>
              <p className="text-muted-foreground text-xs">
                Platform view for <span className="text-foreground font-medium">{selectedBusinessLabel}</span> includes
                drafts and live categories. Tenants only see rows where <span className="font-medium">Publish</span> is
                on.
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {categoriesForSelectedBusiness.items.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No categories yet{canManage ? " — add one with the form above." : "."}
                </p>
              ) : (
                categoriesForSelectedBusiness.items.map((category) => (
                  <CategoryPublishHighlight
                    key={category.id}
                    rowId={`blueprint-category-${category.id}`}
                    emphasize={
                      canManage &&
                      categoryNotice === "category_published" &&
                      publishedCategoryId === category.id
                    }
                  >
                    {canManage ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          {!category.visible_to_tenants ? (
                            <Badge variant="secondary" className="font-normal">
                              Draft
                            </Badge>
                          ) : null}
                          {category.published_to_all_businesses ? (
                            <Badge variant="outline" className="font-normal">
                              All business types
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="font-normal">
                              {selectedBusinessLabel}
                            </Badge>
                          )}
                          <span className="text-muted-foreground text-xs">
                            {!category.visible_to_tenants
                              ? "Not visible to tenants until you publish."
                              : category.published_to_all_businesses
                                ? "Live for every vertical once published."
                                : "Live only for this business type."}
                          </span>
                        </div>
                        <form
                          action={updateDocumentBlueprintCategoryFormAction}
                          className="flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-end"
                        >
                          <input type="hidden" name="id" value={category.id} />
                          <input type="hidden" name="redirect_tab" value="category" />
                          <input type="hidden" name="redirect_business" value={selectedBusiness} />
                          <input
                            name="name"
                            defaultValue={category.name}
                            className="border-input h-9 min-w-[10rem] flex-1 rounded-md border px-3 text-sm"
                            required
                          />
                          <div className="grid gap-1">
                            <label className="text-muted-foreground text-xs" htmlFor={`cat-status-${category.id}`}>
                              Status
                            </label>
                            <select
                              id={`cat-status-${category.id}`}
                              name="status"
                              defaultValue={category.status}
                              className="border-input h-9 w-full min-w-[6.5rem] rounded-md border px-3 text-sm xl:w-auto"
                            >
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                            </select>
                          </div>
                          <div className="grid gap-1">
                            <label className="text-muted-foreground text-xs" htmlFor={`cat-scope-${category.id}`}>
                              Tenant scope
                            </label>
                            <select
                              id={`cat-scope-${category.id}`}
                              name="published_to_all_businesses"
                              defaultValue={category.published_to_all_businesses ? "1" : "0"}
                              className="border-input h-9 w-full min-w-[9rem] rounded-md border px-3 text-sm xl:w-auto"
                            >
                              <option value="0">This type only</option>
                              <option value="1">All types</option>
                            </select>
                          </div>
                          <div className="grid gap-1">
                            <label className="text-muted-foreground text-xs" htmlFor={`cat-publish-${category.id}`}>
                              Publish
                            </label>
                            <select
                              id={`cat-publish-${category.id}`}
                              name="visible_to_tenants"
                              defaultValue={category.visible_to_tenants ? "1" : "0"}
                              className="border-input h-9 w-full min-w-[9rem] rounded-md border px-3 text-sm xl:w-auto"
                            >
                              <option value="0">Off (draft)</option>
                              <option value="1">On</option>
                            </select>
                          </div>
                          <Button size="sm" variant="outline" type="submit" className="shrink-0">
                            <Save className="mr-1 size-4" aria-hidden />
                            Save
                          </Button>
                        </form>
                        <div className="flex items-center justify-end">
                          <form action={deleteDocumentBlueprintCategoryFormAction}>
                            <input type="hidden" name="id" value={category.id} />
                            <input type="hidden" name="redirect_tab" value="category" />
                            <input type="hidden" name="redirect_business" value={selectedBusiness} />
                            <Button size="sm" variant="destructive" type="submit">
                              <Trash2 className="mr-1 size-4" aria-hidden />
                              Delete
                            </Button>
                          </form>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-sm">{category.name}</p>
                        <div className="flex flex-wrap gap-2">
                          {!category.visible_to_tenants ? (
                            <Badge variant="secondary">Draft</Badge>
                          ) : (
                            <Badge variant="success">Published</Badge>
                          )}
                          {category.published_to_all_businesses ? (
                            <Badge variant="outline">All business types</Badge>
                          ) : null}
                          <Badge
                            variant={category.status === "active" ? "success" : "secondary"}
                          >
                            {category.status}
                          </Badge>
                        </div>
                      </div>
                    )}
                  </CategoryPublishHighlight>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "documents" && hasBusinesses ? (
        <div className="flex flex-col gap-4">
          {documentNotice === "document_published" ? (
            <Alert className="animate-in fade-in zoom-in-95 slide-in-from-top-3 border-emerald-300 bg-emerald-50 text-emerald-950 duration-500">
              <CheckCircle2 className="text-emerald-600" aria-hidden />
              <AlertTitle>Published</AlertTitle>
              <AlertDescription className="text-emerald-900/90">
                This library document is live — tenant admins see it in the document library where scope and status
                apply.
              </AlertDescription>
            </Alert>
          ) : documentNotice === "document_created" ? (
            <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950 duration-500 animate-in fade-in slide-in-from-top-2">
              <AlertDescription>Document added to the default library.</AlertDescription>
            </Alert>
          ) : documentNotice === "document_updated" ? (
            <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950 duration-500 animate-in fade-in slide-in-from-top-2">
              <AlertDescription>Document updated.</AlertDescription>
            </Alert>
          ) : documentNotice === "document_deleted" ? (
            <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950 duration-500 animate-in fade-in slide-in-from-top-2">
              <AlertDescription>Document deleted.</AlertDescription>
            </Alert>
          ) : null}
          {documentErrorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{documentErrorMessage}</AlertDescription>
            </Alert>
          ) : null}
          {!canManage ? (
            <Alert>
              <AlertDescription>
                You have read-only access. Creating or editing documents requires the{" "}
                <span className="font-medium">platform tenants manage</span> permission.
              </AlertDescription>
            </Alert>
          ) : null}

          {canManage ? (
            <Card className="border-brand-200/80 shadow-sm" id="create-document">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Create document</CardTitle>
                <p className="text-muted-foreground text-xs">
                  Anchored to <span className="text-foreground font-medium">{selectedBusinessLabel}</span> for naming and categories.
                  Use Tenant default to limit the library item to this vertical or ship it to every business type. Max file size is fixed at 20MB.
                </p>
              </CardHeader>
              <CardContent>
                <form
                  action={createDocumentBlueprintDocumentFormAction}
                  className="flex flex-col gap-3"
                >
                  <input type="hidden" name="industry" value={selectedBusiness} />
                  <input type="hidden" name="redirect_tab" value="documents" />
                  <input type="hidden" name="redirect_business" value={selectedBusiness} />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="grid min-w-0 gap-1">
                      <label className="text-muted-foreground text-xs" htmlFor="new-doc-name">
                        Name
                      </label>
                      <input
                        id="new-doc-name"
                        name="name"
                        className="border-input h-9 w-full rounded-md border px-3 text-sm"
                        placeholder="Document name"
                        required
                      />
                    </div>
                    <div className="grid min-w-0 gap-1">
                      <label className="text-muted-foreground text-xs" htmlFor="new-doc-category">
                        Category
                      </label>
                      <select
                        id="new-doc-category"
                        name="category"
                        defaultValue=""
                        className="border-input h-9 w-full rounded-md border px-3 text-sm"
                      >
                        <option value="">Business-level (no category)</option>
                        {categoriesForSelectedBusiness.items.map((category) => (
                          <option key={category.id} value={category.name}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid min-w-0 gap-1 lg:max-w-xs">
                      <label className="text-muted-foreground text-xs" htmlFor="new-doc-tenant-default">
                        Tenant default
                      </label>
                      <select
                        id="new-doc-tenant-default"
                        name="published_to_all_businesses"
                        defaultValue="0"
                        className="border-input h-9 w-full rounded-md border px-3 text-sm"
                      >
                        <option value="0">This business type only</option>
                        <option value="1">All business types</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid min-w-0 gap-1">
                    <label className="text-muted-foreground text-xs" htmlFor="new-doc-desc">
                      Description (optional)
                    </label>
                    <input
                      id="new-doc-desc"
                      name="default_description"
                      className="border-input h-9 w-full rounded-md border px-3 text-sm"
                      placeholder="Shown to brokers by default"
                    />
                  </div>
                  <Button type="submit" className="w-full sm:w-auto sm:self-start">
                    <Plus className="mr-1 size-4" aria-hidden />
                    Create document
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Documents</CardTitle>
              <p className="text-muted-foreground text-xs">
                Items scoped to <span className="text-foreground font-medium">{selectedBusinessLabel}</span> plus any defaults marked for all business types.
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              {documentsForSelectedBusiness.items.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No documents yet{canManage ? " — add one with the form above." : "."}
                </p>
              ) : (
                documentsForSelectedBusiness.items.map((document) => (
                  <CategoryPublishHighlight
                    key={document.id}
                    rowId={`blueprint-document-${document.id}`}
                    emphasize={
                      canManage &&
                      documentNotice === "document_published" &&
                      publishedDocumentId === document.id
                    }
                  >
                    {canManage ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          {document.published_to_all_businesses ? (
                            <Badge variant="outline" className="font-normal">
                              All business types
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="font-normal">
                              {selectedBusinessLabel}
                            </Badge>
                          )}
                        </div>
                        <form
                          action={updateDocumentBlueprintDocumentFormAction}
                          className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end"
                        >
                          <input type="hidden" name="id" value={document.id} />
                          <input type="hidden" name="redirect_tab" value="documents" />
                          <input type="hidden" name="redirect_business" value={selectedBusiness} />
                          <input
                            name="name"
                            defaultValue={document.name}
                            className="border-input h-9 min-w-[10rem] flex-1 rounded-md border px-3 text-sm"
                            required
                          />
                          <select
                            name="category"
                            defaultValue={document.category ?? ""}
                            className="border-input h-9 min-w-[10rem] flex-1 rounded-md border px-3 text-sm lg:max-w-xs"
                          >
                            <option value="">Business-level (no category)</option>
                            {categoriesForSelectedBusiness.items.map((category) => (
                              <option key={category.id} value={category.name}>
                                {category.name}
                              </option>
                            ))}
                          </select>
                          <div className="grid w-full min-w-[10rem] gap-1 lg:w-56">
                            <label
                              className="text-muted-foreground text-xs"
                              htmlFor={`doc-tenant-default-${document.id}`}
                            >
                              Tenant default
                            </label>
                            <select
                              id={`doc-tenant-default-${document.id}`}
                              name="published_to_all_businesses"
                              defaultValue={document.published_to_all_businesses ? "1" : "0"}
                              className="border-input h-9 w-full rounded-md border px-3 text-sm"
                            >
                              <option value="0">This business type only</option>
                              <option value="1">All business types</option>
                            </select>
                          </div>
                          <input
                            name="default_description"
                            defaultValue={document.default_description ?? ""}
                            className="border-input h-9 min-w-[10rem] flex-1 rounded-md border px-3 text-sm"
                            placeholder="Description (optional)"
                          />
                          <select
                            name="status"
                            defaultValue={document.status ?? "active"}
                            className="border-input h-9 w-full rounded-md border px-3 text-sm lg:w-36"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                          </select>
                          <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              type="submit"
                              name="document_intent"
                              value="save"
                              className="min-w-0 flex-1 sm:flex-initial"
                            >
                              <Save className="mr-1 size-4" aria-hidden />
                              Save
                            </Button>
                            <Button
                              size="sm"
                              type="submit"
                              name="document_intent"
                              value="publish"
                              className="min-w-0 flex-1 sm:flex-initial"
                            >
                              <Rocket className="mr-1 size-4" aria-hidden />
                              Publish
                            </Button>
                          </div>
                        </form>
                      </>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {document.published_to_all_businesses ? (
                            <Badge variant="outline" className="font-normal">
                              All business types
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="font-normal">
                              {selectedBusinessLabel}
                            </Badge>
                          )}
                        </div>
                        <p className="font-medium text-sm">{document.name}</p>
                        <p className="text-muted-foreground text-xs">
                          {document.default_description || "No default description"}
                        </p>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="info">
                        {document.category || "Business-level"}
                      </Badge>
                      {canManage ? (
                        <form action={deleteDocumentBlueprintDocumentFormAction}>
                          <input type="hidden" name="id" value={document.id} />
                          <input type="hidden" name="redirect_tab" value="documents" />
                          <input type="hidden" name="redirect_business" value={selectedBusiness} />
                          <Button size="sm" variant="destructive" type="submit">
                            <Trash2 className="mr-1 size-4" aria-hidden />
                            Delete
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  </CategoryPublishHighlight>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "template" && hasBusinesses ? (
        <div className="flex flex-col gap-4">
          {templateNotice === "template_published" ? (
            <Alert className="animate-in fade-in zoom-in-95 slide-in-from-top-3 border-emerald-300 bg-emerald-50 text-emerald-950 duration-500">
              <CheckCircle2 className="text-emerald-600" aria-hidden />
              <AlertTitle>Published</AlertTitle>
              <AlertDescription className="text-emerald-900/90">
                This default template is live — tenant admins see it in their template library for this business type.
              </AlertDescription>
            </Alert>
          ) : templateNotice === "template_created" ||
            templateNotice === "template_updated" ||
            templateNotice === "template_deleted" ||
            templateNotice === "template_cloned" ||
            templateNotice === "template_document_created" ||
            templateNotice === "template_document_updated" ||
            templateNotice === "template_document_deleted" ? (
            <Alert className="border-emerald-200 bg-emerald-50/90 text-emerald-950 duration-500 animate-in fade-in slide-in-from-top-2">
              <AlertDescription>
                {templateNotice === "template_created"
                  ? "Template saved as a draft — add checklist documents below, then publish when tenant admins should receive it."
                  : templateNotice === "template_updated"
                    ? "Template updated."
                    : templateNotice === "template_deleted"
                      ? "Template deleted."
                      : templateNotice === "template_cloned"
                        ? "Template cloned to the target business type."
                        : templateNotice === "template_document_created"
                          ? "Checklist line added."
                          : templateNotice === "template_document_updated"
                            ? "Checklist line updated."
                            : "Checklist line removed."}
              </AlertDescription>
            </Alert>
          ) : null}
          {templateErrorMessage ? (
            <Alert variant="destructive">
              <AlertDescription>{templateErrorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {!canManage ? (
            <Alert>
              <AlertDescription>
                You have read-only access. Creating or editing default templates requires the{" "}
                <span className="font-medium">platform tenants manage</span> permission.
              </AlertDescription>
            </Alert>
          ) : null}

          {canManage ? (
            <div className="space-y-3" id="create-template">
              <div>
                <h2 className="text-base font-semibold">Create default template</h2>
                <p className="text-muted-foreground mt-1 text-xs">
                  Select blueprint documents for this business type, arrange the checklist, then publish. Tenant admins
                  receive published packs in their template library.
                </p>
              </div>
              <BlueprintCreatePublishTemplateForm
                industry={selectedBusiness}
                redirectTab="template"
                redirectBusiness={selectedBusiness}
                businessLabel={selectedBusinessLabel}
                libraryDocuments={documentsForSelectedBusiness.items.map((d) => ({
                  id: d.id,
                  name: d.name,
                  category: d.category ?? null,
                  default_description: d.default_description ?? null,
                }))}
              />
            </div>
          ) : null}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Default templates</CardTitle>
              <p className="text-muted-foreground text-xs">
                Platform view for <span className="text-foreground font-medium">{selectedBusinessLabel}</span>. Tenant
                admins see published packs alongside org-owned templates.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {templatesForSelectedBusiness.items.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  No templates yet{canManage ? " — add one with the form above." : "."}
                </p>
              ) : (
                templatesForSelectedBusiness.items.map((template) => (
                  <CategoryPublishHighlight
                    key={template.id}
                    rowId={`blueprint-template-${template.id}`}
                    emphasize={
                      canManage &&
                      templateNotice === "template_published" &&
                      publishedTemplateId === template.id
                    }
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {!template.published_at ? (
                          <Badge variant="secondary" className="font-normal">
                            Draft
                          </Badge>
                        ) : (
                          <Badge variant="success" className="font-normal">
                            Published
                          </Badge>
                        )}
                        <Badge variant="outline" className="font-normal">
                          {template.documents.length} checklist line
                          {template.documents.length === 1 ? "" : "s"}
                        </Badge>
                      </div>

                      {canManage ? (
                        <>
                          <form
                            action={updateDocumentBlueprintTemplateFormAction}
                            className="flex flex-col gap-2 xl:flex-row xl:flex-wrap xl:items-end"
                          >
                            <input type="hidden" name="id" value={template.id} />
                            <input type="hidden" name="redirect_tab" value="template" />
                            <input type="hidden" name="redirect_business" value={selectedBusiness} />
                            <input
                              name="name"
                              defaultValue={template.name}
                              className="border-input h-9 min-w-[10rem] flex-1 rounded-md border px-3 text-sm"
                              required
                            />
                            <textarea
                              name="description"
                              rows={2}
                              defaultValue={template.description ?? ""}
                              className="border-input min-h-[2.75rem] min-w-[10rem] flex-1 rounded-md border px-3 py-2 text-sm xl:max-w-md"
                              placeholder="Description"
                            />
                            <Button size="sm" variant="outline" type="submit" className="shrink-0">
                              <Save className="mr-1 size-4" aria-hidden />
                              Save
                            </Button>
                          </form>
                          <div className="flex flex-wrap items-center gap-2">
                            <form action={publishDocumentBlueprintTemplateFormAction}>
                              <input type="hidden" name="template_id" value={template.id} />
                              <input type="hidden" name="redirect_tab" value="template" />
                              <input type="hidden" name="redirect_business" value={selectedBusiness} />
                              <Button size="sm" type="submit">
                                <Rocket className="mr-1 size-4" aria-hidden />
                                Publish
                              </Button>
                            </form>
                            <form action={deleteDocumentBlueprintTemplateFormAction}>
                              <input type="hidden" name="id" value={template.id} />
                              <input type="hidden" name="redirect_tab" value="template" />
                              <input type="hidden" name="redirect_business" value={selectedBusiness} />
                              <Button size="sm" variant="destructive" type="submit">
                                <Trash2 className="mr-1 size-4" aria-hidden />
                                Delete template
                              </Button>
                            </form>
                          </div>

                          <div className="border-border space-y-3 border-t pt-3">
                            <p className="text-muted-foreground text-xs font-medium">Checklist documents</p>
                            {template.documents.length === 0 ? (
                              <p className="text-muted-foreground text-sm">No lines yet — add one below.</p>
                            ) : (
                              <div className="space-y-3">
                                {template.documents.map((doc) => (
                                  <div
                                    key={doc.id}
                                    className="bg-muted/40 space-y-2 rounded-md border border-slate-200/80 p-3"
                                  >
                                    <form
                                      action={updateDocumentBlueprintTemplateDocumentFormAction}
                                      className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-end"
                                    >
                                      <input type="hidden" name="template_id" value={template.id} />
                                      <input type="hidden" name="document_id" value={doc.id} />
                                      <input type="hidden" name="redirect_tab" value="template" />
                                      <input type="hidden" name="redirect_business" value={selectedBusiness} />
                                      <input
                                        name="name"
                                        defaultValue={doc.name}
                                        className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm"
                                        required
                                      />
                                      <select
                                        name="category"
                                        defaultValue={doc.category ?? ""}
                                        className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm lg:max-w-[12rem]"
                                      >
                                        <option value="">No category label</option>
                                        {categoriesForSelectedBusiness.items.map((category) => (
                                          <option key={category.id} value={category.name}>
                                            {category.name}
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        name="description"
                                        defaultValue={doc.description ?? ""}
                                        className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm"
                                        placeholder="Line description"
                                      />
                                      <select
                                        name="is_required"
                                        defaultValue={doc.is_required ? "1" : "0"}
                                        className="border-input h-9 w-full rounded-md border px-3 text-sm lg:w-36"
                                      >
                                        <option value="1">Required</option>
                                        <option value="0">Optional</option>
                                      </select>
                                      <Button size="sm" variant="outline" type="submit" className="shrink-0">
                                        <Save className="mr-1 size-4" aria-hidden />
                                        Save line
                                      </Button>
                                    </form>
                                    <div className="flex justify-end">
                                      <form action={deleteDocumentBlueprintTemplateDocumentFormAction}>
                                        <input type="hidden" name="template_id" value={template.id} />
                                        <input type="hidden" name="document_id" value={doc.id} />
                                        <input type="hidden" name="redirect_tab" value="template" />
                                        <input type="hidden" name="redirect_business" value={selectedBusiness} />
                                        <Button size="sm" variant="ghost" type="submit" className="text-destructive">
                                          <Trash2 className="mr-1 size-4" aria-hidden />
                                          Remove line
                                        </Button>
                                      </form>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                            <form
                              action={createDocumentBlueprintTemplateDocumentFormAction}
                              className="flex flex-col gap-2 border-t border-dashed pt-3 lg:flex-row lg:flex-wrap lg:items-end"
                            >
                              <input type="hidden" name="template_id" value={template.id} />
                              <input type="hidden" name="redirect_tab" value="template" />
                              <input type="hidden" name="redirect_business" value={selectedBusiness} />
                              <input
                                name="name"
                                className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm"
                                placeholder="New line name"
                                required
                              />
                              <select
                                name="category"
                                defaultValue=""
                                className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm lg:max-w-[12rem]"
                              >
                                <option value="">No category label</option>
                                {categoriesForSelectedBusiness.items.map((category) => (
                                  <option key={category.id} value={category.name}>
                                    {category.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                name="description"
                                className="border-input h-9 min-w-[8rem] flex-1 rounded-md border px-3 text-sm"
                                placeholder="Description (optional)"
                              />
                              <select
                                name="is_required"
                                defaultValue="1"
                                className="border-input h-9 w-full rounded-md border px-3 text-sm lg:w-36"
                              >
                                <option value="1">Required</option>
                                <option value="0">Optional</option>
                              </select>
                              <Button size="sm" variant="secondary" type="submit" className="shrink-0">
                                <Plus className="mr-1 size-4" aria-hidden />
                                Add line
                              </Button>
                            </form>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-medium text-sm">{template.name}</p>
                          <p className="text-muted-foreground text-xs">{template.description || "No description"}</p>
                          <ul className="text-muted-foreground list-inside list-disc text-xs">
                            {template.documents.map((doc) => (
                              <li key={doc.id}>
                                {doc.name}
                                {doc.category ? ` · ${doc.category}` : ""}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </CategoryPublishHighlight>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
