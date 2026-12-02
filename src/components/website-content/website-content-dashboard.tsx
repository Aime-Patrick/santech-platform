"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Search,
  MoreHorizontal,
  ExternalLink,
  Copy,
  Trash2,
  Pencil,
  FileText,
  Settings2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PublishedBadge } from "@/components/shared/status-badge";
import {
  ReusableDataTable,
  type ReusableDataTableColumn,
} from "@/components/shared/reusable-data-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useCreateWebsiteEntry,
  useDeleteWebsiteEntry,
  useWebsiteEntries,
} from "@/features/website-content";

// ─── Types ───────────────────────────────────────────────────────────────────

type WebsiteEntry = {
  id: string;
  contentType: string;
  sourceDocumentId: string;
  sourceId?: string | null;
  slug: string | null;
  title: string | null;
  status: string;
  sourceUpdatedAt: string | null;
  updatedAt: string;
  payload: unknown;
};

type PayloadRecord = Record<string, unknown>;

function payloadOf(entry: WebsiteEntry): PayloadRecord {
  return entry.payload && typeof entry.payload === "object" && !Array.isArray(entry.payload)
    ? (entry.payload as PayloadRecord)
    : {};
}

function labelForType(type: string | null) {
  return type
    ? type.split("-").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ")
    : "Website Content";
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ─── Status Badge ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  if (status === "PUBLISHED")
    return <PublishedBadge />;
  if (status === "ARCHIVED")
    return <Badge variant="secondary">Archived</Badge>;
  return <Badge variant="outline">Draft</Badge>;
}

// ─── Row Actions Dropdown ─────────────────────────────────────────────────────

function EntryActions({
  entry,
  contentType,
  openId,
  setOpenId,
  onDelete,
  onDuplicate,
}: {
  entry: WebsiteEntry;
  contentType: string | null;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  onDelete: (entry: WebsiteEntry) => void;
  onDuplicate: (entry: WebsiteEntry) => void;
}) {
  const isOpen = openId === entry.id;
  const href = `/dashboard/website-content/${entry.id}?type=${contentType ?? entry.contentType}`;

  return (
    <DropdownMenu
      open={isOpen}
      onOpenChange={(open) => setOpenId(open ? entry.id : null)}
    >
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={`Actions for ${entry.title ?? "entry"}`}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <MoreHorizontal className="size-4" />
          </button>
        }
      />
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          render={<Link href={href} />}
          className="gap-2.5 px-3 py-2 text-slate-700"
        >
          <Pencil className="size-3.5 text-slate-400" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<a href={href} target="_blank" rel="noreferrer" />}
          className="gap-2.5 px-3 py-2 text-slate-700"
        >
          <ExternalLink className="size-3.5 text-slate-400" />
          Open in new tab
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => onDuplicate(entry)}
          className="gap-2.5 px-3 py-2 text-slate-700"
        >
          <Copy className="size-3.5 text-slate-400" />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => onDelete(entry)}
          className="gap-2.5 px-3 py-2"
        >
          <Trash2 className="size-3.5" />
          Delete entry
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ─── Empty State ─────────────────────────────────────────────────────────────

function EmptyState({ label, actionLabel, onCreate }: { label: string; actionLabel?: string; onCreate: () => void }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-slate-100">
        <FileText className="size-6 text-slate-400" />
      </div>
      <p className="text-sm font-medium text-slate-700">No {label.toLowerCase()} entries yet</p>
      <p className="mt-1 text-xs text-slate-400">{actionLabel ? "Add the current SAN HUB slides as editable drafts." : "Create your first entry to get started."}</p>
      <Button
        type="button"
        onClick={onCreate}
        variant="outline"
        size="sm"
        className="mt-5 border-[#d9d7ff] text-[#4a45ff] hover:bg-[#f0efff]"
      >
        <Plus className="size-3.5" />
        {actionLabel ?? "Create entry"}
      </Button>
    </div>
  );
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export function WebsiteContentDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contentType = searchParams.get("type");
  const collectionLabel = labelForType(contentType);

  const entriesQuery = useWebsiteEntries(contentType);
  const entries = entriesQuery.data?.data ?? [];
  const createMutation = useCreateWebsiteEntry();
  const deleteMutation = useDeleteWebsiteEntry();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [openId, setOpenId] = React.useState<string | null>(null);

  // ── Filter ──────────────────────────────────────────────────────────────
  const filtered = entries.filter((entry) => {
    if (statusFilter !== "ALL" && entry.status !== statusFilter) return false;
    return [entry.title ?? "", entry.contentType, entry.slug ?? ""]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  // ── Create new entry → navigate straight to editor ──────────────────────
  const isSiteSetting = contentType === "site-setting";
  const isSiteStat = contentType === "site-stat";
  const isDrivingChangeStory = contentType === "driving-change-story";
  const isDrivingChangeTopic = contentType === "driving-change-topic";
  const isCertificate = contentType === "certificate";
  const isRecognition = contentType === "recognition";
  const isSanHubHeroSlide = contentType === "san-hub-hero-slide";

  const sanHubHeroStarters = [
    {
      title: "Learn by doing.",
      payload: {
        title: "Learn by doing.",
        eyebrow: "Practical learning",
        description: "Focused pathways and project-based learning.",
        cta: "See learning pathways",
        href: "/san-hub/courses",
        image: "/images/techforwardlive2026-photo-download-1of1/Highlights/CEPSTUDIO(132).jpg",
        sortOrder: 0,
      },
    },
    {
      title: "Build the next idea.",
      payload: {
        title: "Build the next idea.",
        eyebrow: "Trending programs",
        description: "Practical programs for testing and building solutions.",
        cta: "Explore programs",
        href: "/san-hub?section=programs",
        image: "/images/techforwardlive2026-photo-download-1of1/Highlights/CEPSTUDIO(178).jpg",
        sortOrder: 1,
      },
    },
    {
      title: "Grow useful capability.",
      payload: {
        title: "Grow useful capability.",
        eyebrow: "Featured courses",
        description: "Courses, mentorship, and community for practical digital skills.",
        cta: "Explore courses",
        href: "/san-hub/courses",
        image: "/images/techforwardlive2026-photo-download-1of1/Highlights/CEPSTUDIO(154).jpg",
        sortOrder: 2,
      },
    },
  ] as const;

  function handleCreate() {
    const defaultPayload = isSiteSetting
      ? {
          siteName: "SAN TECH",
          siteTitle: "SAN TECH | Technology. Innovation. Impact.",
          siteDescription:
            "SAN TECH builds technology, skills, and innovation systems for a more connected Africa.",
          homepageVideo: null,
          homepageVideoPoster: null,
          eVisitorsVideo: null,
          eVisitorsVideoPoster: null,
          logo: null,
          favicon: null,
          calendlyUrl: "",
          companyProfilePdf: null,
        }
      : isSiteStat
        ? { value: 0, suffix: "", label: "" }
      : isDrivingChangeStory
        ? {
            title: "",
            slug: "",
            sectionKey: "impact",
            category: "",
            categoryLabel: "",
            publishedDate: "",
            readingTime: "3 min read",
            coverImage: null,
            coverImageAlt: "",
            excerpt: "",
            location: "",
            institution: "",
            body: [],
            statLabel: "",
            statValue: "",
          }
      : isDrivingChangeTopic
        ? { topicId: "", sectionKey: "impact", label: "", subtitle: "", sortOrder: 0 }
      : isCertificate
        ? {
            title: "New certificate",
            issuer: "",
            owner: "SAN TECH",
            ownerType: "company",
            description: "",
            orientation: "portrait",
            image: null,
            imageAlt: "",
            file: null,
          }
        : isRecognition
          ? {
              title: "New recognition",
              year: "",
              description: "",
              badge: "",
              image: null,
              imageAlt: "",
            }
          : isSanHubHeroSlide
            ? {
                title: "New SAN HUB hero slide",
                eyebrow: "Practical learning",
                description: "Focused pathways and project-based learning.",
                cta: "See learning pathways",
                href: "/san-hub/courses",
                image: null,
                sortOrder: entries.length,
              }
          : {};

    createMutation.mutate(
      {
        contentType: contentType ?? "page",
        title: isSiteSetting ? "SAN TECH Site Settings" : isSiteStat ? "New site stat" : isDrivingChangeStory ? "New Driving Change story" : isDrivingChangeTopic ? "New Driving Change topic" : isCertificate ? "New certificate" : isRecognition ? "New recognition" : isSanHubHeroSlide ? "New SAN HUB hero slide" : "New entry",
        slug: isSiteSetting ? "site-settings" : null,
        payload: defaultPayload,
        status: isSiteSetting ? "PUBLISHED" : "DRAFT",
      },
      {
        onSuccess(result) {
          router.push(
            `/dashboard/website-content/${result.data.id}?type=${contentType ?? "page"}`
          );
        },
      }
    );
  }

  // ── Duplicate ────────────────────────────────────────────────────────────
  async function handleCreateSanHubHeroStarters() {
    const existingTitles = new Set(entries.map((entry) => entry.title));
    let firstCreatedId: string | undefined;
    try {
      for (const slide of sanHubHeroStarters) {
        if (existingTitles.has(slide.title)) continue;
        const result = await createMutation.mutateAsync({
          contentType: "san-hub-hero-slide",
          title: slide.title,
          payload: slide.payload,
          status: "DRAFT",
        });
        firstCreatedId ??= result.data.id;
      }
      if (firstCreatedId) {
        router.push(`/dashboard/website-content/${firstCreatedId}?type=san-hub-hero-slide`);
      }
    } catch {
      // The mutation error is displayed in the dashboard; a retry skips slides already created.
    }
  }

  function handleDuplicate(entry: WebsiteEntry) {
    createMutation.mutate(
      {
        contentType: entry.contentType,
        title: "Copy of " + (entry.title ?? "entry"),
        slug: entry.slug ? entry.slug + "-copy" : null,
        payload: entry.payload,
        status: "DRAFT",
      },
      {
        onSuccess(result) {
          router.push(
            `/dashboard/website-content/${result.data.id}?type=${entry.contentType}`
          );
        },
      }
    );
  }

  // ── Delete ───────────────────────────────────────────────────────────────
  function handleDelete(entry: WebsiteEntry) {
    if (!window.confirm(`Delete "${entry.title ?? "this entry"}"? This cannot be undone.`)) return;
    deleteMutation.mutate(entry.id);
  }

  const columns: ReusableDataTableColumn<WebsiteEntry>[] = [
    ...(isSanHubHeroSlide ? [{
      id: "sortOrder",
      header: "Order",
      className: "w-20 tabular-nums text-muted-foreground",
      cell: (entry: WebsiteEntry) => {
        const payload = payloadOf(entry);
        return typeof payload.sortOrder === "number" ? payload.sortOrder + 1 : "—";
      },
    }] : []),
    {
      id: "title",
      header: "Title",
      headerClassName: "w-[58%]",
      cell: (entry) => (
        <Link
          href={`/dashboard/website-content/${entry.id}?type=${contentType ?? entry.contentType}`}
          className="font-medium text-foreground transition-colors hover:text-primary"
        >
          {entry.title ?? (
            <span className="italic text-muted-foreground">Untitled</span>
          )}
        </Link>
      ),
    },
    {
      id: "updatedAt",
      header: "Last updated",
      cell: (entry) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(entry.updatedAt ?? entry.sourceUpdatedAt)}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (entry) => <StatusBadge status={entry.status} />,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      headerClassName: "w-10 text-right",
      className: "text-right",
      cell: (entry) => (
        <EntryActions
          entry={entry}
          contentType={contentType}
          openId={openId}
          setOpenId={setOpenId}
          onDelete={handleDelete}
          onDuplicate={handleDuplicate}
        />
      ),
    },
  ];

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <section className="min-h-full space-y-6 pb-10">
      {/* Header */}
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1f2c55]">
            {collectionLabel}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {entriesQuery.isLoading
              ? "Loading…"
              : `${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`}
          </p>
        </div>

        <Button
          type="button"
          onClick={handleCreate}
          disabled={createMutation.isPending}
          className="bg-[#4a45ff] text-white shadow-sm hover:bg-[#3934db] disabled:opacity-60"
        >
          <Plus className="size-4" />
          {createMutation.isPending ? "Creating…" : isSanHubHeroSlide ? "New slide" : "New entry"}
        </Button>
      </header>

      {createMutation.isError && isSanHubHeroSlide ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-foreground">
          <span>Could not create the slide. {createMutation.error.message}</span>
          <Button type="button" variant="outline" onClick={() => void handleCreateSanHubHeroStarters()}>Retry starter slides</Button>
        </div>
      ) : null}

      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search entries…"
            className="h-9 w-56 rounded-lg border-slate-200 bg-white pl-9 text-sm placeholder:text-slate-400 focus-visible:ring-[#4a45ff]/30"
          />
        </div>

        {/* Keep the compact status filter native so it remains lightweight in the toolbar. */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#4a45ff]/30"
        >
          <option value="ALL">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>

        <div className="ml-auto">
          <Button
            variant="outline"
            size="icon"
            aria-label="Collection settings"
            className="size-9 rounded-lg border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700"
          >
            <Settings2 className="size-4" />
          </Button>
        </div>
      </div>

      {/* Table / skeleton / empty */}
      <ReusableDataTable
        ariaLabel={`${collectionLabel} entries`}
        data={filtered}
        columns={columns}
        getRowId={(entry) => entry.id}
        resetKey={`${contentType ?? "all"}:${search}:${statusFilter}`}
        isLoading={entriesQuery.isLoading}
        emptyState={
          <EmptyState
            label={collectionLabel}
            actionLabel={isSanHubHeroSlide ? "Add current slides" : undefined}
            onCreate={isSanHubHeroSlide ? () => void handleCreateSanHubHeroStarters() : handleCreate}
          />
        }
        errorState={
          entriesQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-foreground"
            >
              <span>
                Could not load {collectionLabel.toLowerCase()} entries.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void entriesQuery.refetch()}
              >
                Retry
              </Button>
            </div>
          ) : undefined
        }
      />
    </section>
  );
}
