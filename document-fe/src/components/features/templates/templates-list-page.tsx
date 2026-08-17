"use client";

import * as React from "react";
import Link from "next/link";
import { FolderTree, FileStack, LayoutTemplate, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTemplates } from "@/hooks/use-templates";
import type { AuthUser } from "@/lib/api/schemas/auth";

import { CategoryManagementPage } from "./category-management-page";
import { DocumentLibraryPage } from "./document-library-page";
import { TemplatesTable } from "./templates-table";

type Props = {
  user: AuthUser;
};

/**
 * Landing page for the Templates module.
 *
 * Access:
 *   - All internal roles can view.
 *   - Admins and brokers can create; the policy enforces the real boundary.
 */
export function TemplatesListPage({ user }: Props) {
  const canCreate =
    user.roles.includes("admin") || user.roles.includes("broker");

  const [search, setSearch] = React.useState("");
  const [includeArchived, setIncludeArchived] = React.useState(false);

  // Debounce the query so every keystroke doesn't hit the BFF.
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  React.useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(id);
  }, [search]);

  const templatesQuery = useTemplates({
    includeArchived,
    q: debouncedSearch.trim() ? debouncedSearch.trim() : undefined,
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Document &amp; Templates</h1>
          <p className="text-muted-foreground text-sm">
            Create and manage reusable document request templates for faster, more efficient workflows.
          </p>
        </div>

        {canCreate ? (
          <Button asChild>
            <Link href="/templates/new">
              <Plus aria-hidden />
              New template
            </Link>
          </Button>
        ) : null}
      </header>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="rounded-md border p-3">
          <p className="text-xs font-semibold text-muted-foreground">Step 1</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-medium">
            <FolderTree className="size-4" aria-hidden />
            Create categories
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Define category buckets first so document selection is consistent.
          </p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-xs font-semibold text-muted-foreground">Step 2</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-medium">
            <FileStack className="size-4" aria-hidden />
            Build document library
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add reusable document definitions under the right category.
          </p>
        </div>
        <div className="rounded-md border p-3">
          <p className="text-xs font-semibold text-muted-foreground">Step 3</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-medium">
            <LayoutTemplate className="size-4" aria-hidden />
            Assemble templates
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Pick library docs and save ready-to-use request templates.
          </p>
        </div>
      </section>

      <Tabs defaultValue="categories" className="space-y-4">
        <TabsList className="h-auto p-1">
          <TabsTrigger value="categories" className="gap-2">
            <FolderTree className="size-4" aria-hidden />
            Categories
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-2">
            <FileStack className="size-4" aria-hidden />
            Documents
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-2">
            <LayoutTemplate className="size-4" aria-hidden />
            Templates
          </TabsTrigger>
        </TabsList>
        <TabsContent value="categories">
          <CategoryManagementPage user={user} />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentLibraryPage user={user} />
        </TabsContent>
        <TabsContent value="templates" className="space-y-4">
          <section aria-label="Filters" className="flex flex-wrap items-center gap-4">
            <div className="relative w-full max-w-sm">
              <Search
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              />
              <Input
                placeholder="Search templates"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
                aria-label="Search templates"
              />
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="templates-include-archived"
                checked={includeArchived}
                onCheckedChange={setIncludeArchived}
              />
              <Label htmlFor="templates-include-archived" className="text-muted-foreground text-sm">
                Include archived
              </Label>
            </div>
          </section>
          <TemplatesTable query={templatesQuery} canEdit={canCreate} emptyCanCreate={canCreate} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
