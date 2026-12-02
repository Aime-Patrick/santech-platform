"use client";

import * as React from "react";
import { Select } from "@base-ui/react/select";
import { Archive, BookOpen, Check, ChevronDown, Grid2X2, List, MoreHorizontal, Pencil, Plus, RefreshCw, Search, X } from "lucide-react";
import { useArchiveCatalogItem, useCatalogItems, useCreateCatalogItem } from "@/features/catalog";
import { CatalogEditor } from "@/components/catalog/catalog-editor";
import type { CatalogItem } from "@/features/catalog";
import { Badge } from "@/components/ui/badge";
import { PublishedBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/dashboard/empty-state";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { slugify } from "@/lib/slugify";

const statuses = ["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const;
type StatusFilter = (typeof statuses)[number];

function statusVariant(status: CatalogItem["status"]) {
  if (status === "ARCHIVED") return "destructive" as const;
  return "secondary" as const;
}

function CatalogStatusBadge({ status }: { status: CatalogItem["status"] }) {
  return status === "PUBLISHED"
    ? <PublishedBadge />
    : <Badge variant={statusVariant(status)}>{status}</Badge>;
}

export function CatalogDashboard({ categoryScope, canCreate = true, canManage = false, canDelete = false }: { categoryScope?: string; canCreate?: boolean; canManage?: boolean; canDelete?: boolean }) {
  const { data, isLoading, isError, error, refetch } = useCatalogItems();
  const createMutation = useCreateCatalogItem();
  const archiveMutation = useArchiveCatalogItem();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("ALL");
  const [showCreate, setShowCreate] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState(categoryScope ?? "Courses");
  const [editingItem, setEditingItem] = React.useState<CatalogItem | null>(null);
  const [view, setView] = React.useState<"grid" | "table">("table");

  const allItems = data?.data ?? [];
  const items = categoryScope ? allItems.filter((item) => item.category === categoryScope) : allItems;
  const filteredItems = items.filter((item) => {
    if (status !== "ALL" && item.status !== status) return false;
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [item.title, item.slug, item.category, item.provider ?? ""].some((value) => value.toLowerCase().includes(query));
  });

  const tableColumns: DataTableColumn<CatalogItem>[] = [
    { id: "rowNumber", header: "#", cell: (_item, index) => <span className="tabular-nums text-muted-foreground">{index + 1}</span>, className: "w-16", headerClassName: "w-16" },
    { id: "title", header: "Title", accessorKey: "title", sortable: true, cell: (item) => <p className="truncate font-medium">{item.title}</p> },
    { id: "category", header: "Category", accessorKey: "category", sortable: true },
    { id: "provider", header: "Provider", accessorKey: "provider", sortable: true, cell: (item) => item.provider ?? "—" },
    { id: "status", header: "Status", accessorKey: "status", sortable: true, cell: (item) => <CatalogStatusBadge status={item.status} /> },
    ...(canManage || canDelete ? [{ id: "actions", header: "", align: "right" as const, cell: (item: CatalogItem) => <DropdownMenu><DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${item.title}`}><MoreHorizontal className="size-4" /></Button>} /><DropdownMenuContent align="end" className="w-36">{canManage ? <DropdownMenuItem onClick={() => setEditingItem(item)}><Pencil className="size-4" /> Edit</DropdownMenuItem> : null}{canDelete ? <DropdownMenuItem disabled={archiveMutation.isPending || item.status === "ARCHIVED"} onClick={() => archiveMutation.mutate(item.id)}><Archive className="size-4" /> Archive</DropdownMenuItem> : null}</DropdownMenuContent></DropdownMenu> }] : []),
  ];
  function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    createMutation.mutate({ title: cleanTitle, slug: slugify(cleanTitle), category, status: "DRAFT" }, {
      onSuccess: () => { setTitle(""); setShowCreate(false); },
    });
  }

  const isProgramManager = categoryScope === "Programs";
  const itemNoun = isProgramManager ? "program" : "catalog item";

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title={isProgramManager ? "Programs" : "Content catalog"}
        description={isProgramManager ? "Create a program first, then add its courses from Courses." : "Manage public SAN HUB offerings with drafts, publishing status, ordering, and safe archival."}
        actions={canCreate ? <Button type="button" onClick={() => setShowCreate((value) => !value)}><Plus className="size-4" /> {isProgramManager ? "Create program" : "New catalog item"}</Button> : null}
      />

      {editingItem ? <CatalogEditor item={editingItem} canManage={canManage} canCreate={canCreate} onClose={() => setEditingItem(null)} /> : null}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Create {itemNoun}</DialogTitle><DialogDescription>{isProgramManager ? "Courses must be created inside a program. Add courses after saving this draft." : "New items start as drafts and can be enriched before publishing."}</DialogDescription></DialogHeader>
          <form onSubmit={submitCreate} className="grid gap-5">
            <label className="grid gap-2"><Label htmlFor="catalog-title">{isProgramManager ? "Program name" : "Title"}</Label><Input id="catalog-title" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isProgramManager ? "e.g. Full-Stack Software Engineering" : "e.g. Advanced Excel & AI Tools"} required /></label>
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              {categoryScope ? <p className="text-sm text-muted-foreground">Type: <span className="font-medium text-foreground">{categoryScope}</span></p> : <label className="grid gap-2"><Label htmlFor="catalog-category">Category</Label><Select.Root value={category} onValueChange={(value) => { if (value) setCategory(value); }}><Select.Trigger id="catalog-category" render={<Button type="button" variant="outline" className="w-full justify-between font-normal" />}><Select.Value /><Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon></Select.Trigger><Select.Portal><Select.Positioner className="z-[60] outline-none"><Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground shadow-md"><Select.List className="max-h-60 overflow-y-auto p-1">{["Courses", "Programs", "Upcoming training", "Events", "Innovation programs"].map((option) => <Select.Item key={option} value={option} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"><Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check className="size-4" aria-hidden="true" /></Select.ItemIndicator><Select.ItemText>{option}</Select.ItemText></Select.Item>)}</Select.List></Select.Popup></Select.Positioner></Select.Portal></Select.Root></label>}
              <Button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? "Creating..." : isProgramManager ? "Create program" : "Create draft"}</Button>
            </div>
          </form>
          {createMutation.isError ? <p className="text-sm text-destructive">{createMutation.error.message}</p> : null}
        </DialogContent>
      </Dialog>


      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground"><BookOpen className="size-4" /> <span>{filteredItems.length} {isProgramManager ? "programs" : "items"}</span></div>
        <div className="flex w-full min-w-0 flex-wrap items-center justify-start gap-2 sm:w-auto sm:justify-end">
          <div className="relative min-w-0 basis-full sm:basis-64"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, category, provider…" className="pl-8 pr-8" />{search ? <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="size-4" /></button> : null}</div>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by status">
            {statuses.map((value) => <Button key={value} type="button" size="sm" variant={status === value ? "secondary" : "ghost"} aria-pressed={status === value} onClick={() => setStatus(value)}>{value === "ALL" ? "All" : value.charAt(0) + value.slice(1).toLowerCase()}</Button>)}
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-lg border bg-background p-1" role="group" aria-label="Catalog view">
            <Button type="button" size="sm" variant={view === "grid" ? "secondary" : "ghost"} aria-pressed={view === "grid"} onClick={() => setView("grid")}><Grid2X2 className="size-4" /><span className="sr-only sm:not-sr-only">Grid</span></Button>
            <Button type="button" size="sm" variant={view === "table" ? "secondary" : "ghost"} aria-pressed={view === "table"} onClick={() => setView("table")}><List className="size-4" /><span className="sr-only sm:not-sr-only">Table</span></Button>
          </div>
        </div>
      </div>
      {isLoading ? <div className="grid gap-3" role="status" aria-label="Loading catalog">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-full" />)}</div> : null}
      {isError ? <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"><span>Unable to load the catalog: {error instanceof Error ? error.message : "Please try again."}</span><Button type="button" variant="outline" onClick={() => void refetch()}><RefreshCw className="size-4" /> Retry</Button></div> : null}
      {!isLoading && !isError && items.length === 0 ? <EmptyState icon={BookOpen} title={isProgramManager ? "No programs yet" : "No catalog items yet"} description={isProgramManager ? "Create a program to organize its courses." : "Create the first draft to begin managing SAN HUB content."} action={canCreate ? <Button type="button" onClick={() => setShowCreate(true)}><Plus className="size-4" /> {isProgramManager ? "Create program" : "Create catalog item"}</Button> : undefined} /> : null}
      {!isLoading && !isError && items.length > 0 && filteredItems.length === 0 ? <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed p-4 text-sm text-muted-foreground"><span>No matching {isProgramManager ? "programs" : "catalog items"}.</span><Button type="button" variant="outline" onClick={() => { setSearch(""); setStatus("ALL"); }}>Clear filters</Button></div> : null}
      {!isLoading && !isError && filteredItems.length > 0 && view === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => <Card key={item.id} className="flex flex-col"><CardHeader><div className="flex items-start justify-between gap-3"><div className="min-w-0"><CardTitle className="truncate">{item.title}</CardTitle></div><CatalogStatusBadge status={item.status} /></div></CardHeader><CardContent className="flex flex-1 flex-col gap-3"><div className="grid grid-cols-2 gap-3 text-xs"><div><p className="text-muted-foreground">Category</p><p className="mt-1 font-medium">{item.category}</p></div><div><p className="text-muted-foreground">Provider</p><p className="mt-1 font-medium">{item.provider ?? "—"}</p></div></div>{canManage || canDelete ? <div className="mt-auto flex justify-end gap-2">{canManage ? <Button type="button" variant="outline" size="sm" onClick={() => setEditingItem(item)}>Edit</Button> : null}{canDelete ? <Button type="button" variant="ghost" size="sm" disabled={archiveMutation.isPending || item.status === "ARCHIVED"} onClick={() => archiveMutation.mutate(item.id)}><Archive className="size-4" /> Archive</Button> : null}</div> : null}</CardContent></Card>)}
        </div>
      ) : !isLoading && !isError && filteredItems.length > 0 ? (
        <DataTable
          data={filteredItems}
          columns={tableColumns}
          getRowId={(item) => item.id}
          pagination
          defaultPage={1}
          pageSize={10}
          pageSizeOptions={[10, 20, 50]}
          showPageSizeSelector
          showTotalCount
          variant="card"
          emptyMessage={isProgramManager ? "No programs match the current filters." : "No catalog items match the current filters."}
        />
      ) : null}
    </section>
  );
}
