"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Check,
  Copy,
  Download,
  FileImage,
  FileVideo,
  Filter,
  Folder,
  FolderPlus,
  Grid2X2,
  Info,
  List,
  Link2,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AssetUploadProgress } from "@/components/media/asset-upload-progress";
import { useAssetUploadQueue } from "@/features/website-content/hooks/use-asset-upload-queue";
import { useFileUpload } from "@/hooks/use-file-upload";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  useAssetFolders,
  useCreateAssetFolder,
  useDeleteAsset,
  useInfiniteAssets,
  useUpdateAsset,
  useReplaceAsset,
  useMoveAssets,
} from "@/features/website-content";
import type { FileWithPreview } from "@/hooks/use-file-upload";
import type { Asset, AssetFolder } from "@/features/website-content/types";

function isVideo(asset: Asset) {
  return (
    asset.format === "video" ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(asset.url) ||
    /\/(?:video|raw)\/upload\//i.test(asset.url) ||
    /\b(?:video|mp4|webm|mov|m4v)\b/i.test(asset.format ?? "")
  );
}

function folderName(path: string) {
  return path.split("/").pop() ?? path;
}

export function MediaLibrary({ folder = "" }: { folder?: string }) {
  const [search, setSearch] = React.useState("");
  const [view, setView] = React.useState<"grid" | "table">("grid");
  const [newOpen, setNewOpen] = React.useState(false);
  const [createFolderOpen, setCreateFolderOpen] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [moveFolderOpen, setMoveFolderOpen] = React.useState(false);
  const [moveFolder, setMoveFolder] = React.useState(folder);
  const [moveIds, setMoveIds] = React.useState<string[]>([]);
  const [selectedAsset, setSelectedAsset] = React.useState<Asset | null>(null);
  const [sortOpen, setSortOpen] = React.useState(false);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [replaceTarget, setReplaceTarget] = React.useState<string | null>(null);
  const replaceInputRef = React.useRef<HTMLInputElement>(null);
  const replaceMutation = useReplaceAsset();
  const moveMutation = useMoveAssets();
  const createFolderMutation = useCreateAssetFolder();
  const [sort, setSort] = React.useState("recent");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const {
    items: uploadItems,
    addFiles: addFilesToQueue,
    retry: retryUpload,
    dismiss: dismissUpload,
    clearFinished: clearFinishedUploads,
    duplicateNotice,
  } = useAssetUploadQueue();
  const onFilesAdded = React.useCallback((files: FileWithPreview[]) => {
    addFilesToQueue(files, folder);
  }, [folder, addFilesToQueue]);
  const [fileUploadState, fileUploadActions] = useFileUpload({
    multiple: true,
    accept: "image/*,video/*,.pdf",
    onFilesAdded,
  });
  const clearUploadFiles = fileUploadActions.clearFiles;
  React.useEffect(() => {
    if (fileUploadState.files.length > 0) clearUploadFiles();
  }, [fileUploadState.files.length, clearUploadFiles]);
  const assetsQuery = useInfiniteAssets(folder);
  const foldersQuery = useAssetFolders(folder);
  const allFoldersQuery = useAssetFolders(undefined, true);
  const assets = assetsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const folders = foldersQuery.data?.data ?? [];
  const allFolders = allFoldersQuery.data?.data ?? [];
  const filtered = assets.filter((asset) => {
    const matchesSearch = `${asset.publicId} ${asset.alternativeText ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const video = isVideo(asset);
    const matchesType =
      typeFilter === "all" ||
      (typeFilter === "video" && video) ||
      (typeFilter === "image" && !video && asset.format !== "pdf") ||
      (typeFilter === "file" && !video && asset.format === "pdf");
    return matchesSearch && matchesType;
  });
  const visibleAssets = [...filtered].sort((a, b) => {
    if (sort === "oldest")
      return (
        new Date(a.createdAt ?? 0).getTime() -
        new Date(b.createdAt ?? 0).getTime()
      );
    if (sort === "nameAsc")
      return folderName(a.publicId).localeCompare(folderName(b.publicId));
    if (sort === "nameDesc")
      return folderName(b.publicId).localeCompare(folderName(a.publicId));
    if (sort === "sizeAsc") return (a.bytes ?? 0) - (b.bytes ?? 0);
    if (sort === "sizeDesc") return (b.bytes ?? 0) - (a.bytes ?? 0);
    return (
      new Date(b.createdAt ?? 0).getTime() -
      new Date(a.createdAt ?? 0).getTime()
    );
  });
  const loadMoreRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          assetsQuery.hasNextPage &&
          !assetsQuery.isFetchingNextPage
        )
          assetsQuery.fetchNextPage();
      },
      { rootMargin: "480px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [
    assetsQuery.hasNextPage,
    assetsQuery.isFetchingNextPage,
    assetsQuery.fetchNextPage,
  ]);
  const toggleSelected = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const openMoveDialog = (ids: string[]) => {
    if (!ids.length) return;
    moveMutation.reset();
    setMoveIds(ids);
    setMoveFolder(folder);
    setMoveFolderOpen(true);
  };
  const moveSelected = () => openMoveDialog(selectedIds);
  const submitMove = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!moveIds.length) return;
    moveMutation.mutate({ ids: moveIds, folder: moveFolder }, {
      onSuccess: () => {
        setSelectedIds((current) => current.filter((id) => !moveIds.includes(id)));
        setMoveFolderOpen(false);
        setMoveIds([]);
      },
    });
  };
  const submitCreateFolder = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    createFolderMutation.mutate({ name, parent: folder }, {
      onSuccess: () => {
        setNewFolderName("");
        setCreateFolderOpen(false);
      },
    });
  };
  const onReplace = (file: FileList | null) => {
    const fileItem = file?.[0];
    if (!fileItem || !replaceTarget) return;
    replaceMutation.mutate({ id: replaceTarget, file: fileItem }, { onSettled: () => { setReplaceTarget(null); if (replaceInputRef.current) replaceInputRef.current.value = ""; } });
  };
  return (
    <section className="min-h-full text-[#172554]">
      <div className="mx-auto max-w-[1500px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xl font-semibold">
              {folder ? folderName(folder) : "Home"}{" "}
              <span className="font-normal text-slate-500">
                ({assets.length} items)
              </span>
            </p>
            {folder ? (
              <Link
                href="/dashboard/media"
                className="mt-1 inline-block text-sm text-[#4a45ff] hover:underline"
              >
                Back to Home
              </Link>
            ) : null}
          </div>
          <div className="relative">
            <input
              {...fileUploadActions.getInputProps({ className: "sr-only" })}
            />
            <Button
              type="button"
              onClick={() => setNewOpen((open) => !open)}
              className="h-9 gap-2 rounded-md bg-[#4a45ff] px-4 text-sm font-semibold text-white hover:bg-[#3934db]"
            >
              New <ChevronDown className="size-4" />
            </Button>
            {newOpen ? (
              <div className="absolute right-0 top-11 z-20 w-56 overflow-hidden rounded-md border border-slate-200 bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    createFolderMutation.reset();
                    setCreateFolderOpen(true);
                    setNewOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-[#f1f0ff] hover:text-[#3730d8]"
                >
                  <FolderPlus className="size-4 text-slate-400" /> New folder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fileUploadActions.openFileDialog();
                    setNewOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-[#f1f0ff] hover:text-[#3730d8]"
                >
                  <Upload className="size-4 text-slate-400" /> File upload
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.alert(
                      "Paste a URL in the asset picker when attaching media to content.",
                    );
                    setNewOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-[#f1f0ff] hover:text-[#3730d8]"
                >
                  <Link2 className="size-4 text-slate-400" /> File upload from
                  URL
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {selectedIds.length ? <div className="flex items-center gap-2 rounded-md bg-[#eeedff] px-3 py-1.5 text-sm text-[#3730d8]"><span>{selectedIds.length} selected</span><Button type="button" variant="outline" className="h-7 border-[#c9c6ff] bg-white text-xs" onClick={moveSelected} disabled={moveMutation.isPending}>{moveMutation.isPending ? "Moving…" : "Move to folder"}</Button><button type="button" className="text-xs underline" onClick={() => setSelectedIds([])}>Clear</button></div> : null}
          <div className="relative">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFilterOpen((open) => !open)}
              className="gap-2 bg-white"
            >
              <Filter className="size-4" /> Filter
            </Button>
            {filterOpen ? (
              <div className="absolute left-0 top-11 z-20 w-64 overflow-hidden rounded-md border border-slate-200 bg-white p-1.5 shadow-lg">
                <p className="px-3 py-2 text-xs font-medium text-slate-500">
                  Type
                </p>
                {[
                  ["all", "All files"],
                  ["image", "Images"],
                  ["video", "Videos"],
                  ["file", "Documents"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setTypeFilter(value);
                      setFilterOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm text-slate-600 hover:bg-[#f1f0ff]"
                  >
                    {label}
                    {typeFilter === value ? (
                      <Check className="size-4 text-[#4a45ff]" />
                    ) : null}
                  </button>
                ))}
                <p className="mt-1 border-t border-slate-100 px-3 py-2 text-xs font-medium text-slate-500">
                  Creation date
                </p>
                <p className="px-3 pb-2 text-xs text-slate-400">
                  Use the Sort menu for date order.
                </p>
              </div>
            ) : null}
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#4a45ff] focus:ring-2 focus:ring-[#4a45ff]/15"
            />
          </div>
          <div className="relative ml-auto">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setSortOpen((open) => !open)}
              className="h-9 gap-2 text-sm text-slate-700"
            >
              Sort:{" "}
              {sort === "recent"
                ? "Most recent updates"
                : sort === "oldest"
                  ? "Oldest uploads"
                  : sort === "nameAsc"
                    ? "A to Z"
                    : sort === "nameDesc"
                      ? "Z to A"
                      : sort === "sizeAsc"
                        ? "File size ascending"
                        : "File size descending"}{" "}
              <ChevronDown className="size-4" />
            </Button>
            {sortOpen ? (
              <div className="absolute right-0 top-11 z-20 w-72 overflow-hidden rounded-md border border-slate-200 bg-white p-1.5 shadow-lg">
                <p className="px-3 py-2 text-xs font-medium text-slate-500">
                  SORT
                </p>
                {[
                  ["oldest", "Oldest uploads"],
                  ["recent", "Most recent updates"],
                  ["nameAsc", "A to Z"],
                  ["nameDesc", "Z to A"],
                  ["sizeAsc", "File size ascending"],
                  ["sizeDesc", "File size descending"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setSort(value);
                      setSortOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded px-3 py-2.5 text-left text-sm text-slate-600 hover:bg-[#f1f0ff]"
                  >
                    {label}
                    {sort === value ? (
                      <Check className="size-4 text-[#4a45ff]" />
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setView("table")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs ${view === "table" ? "bg-slate-100 font-semibold text-slate-800" : "text-slate-500"}`}
            >
              <List className="size-4" /> Table view
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs ${view === "grid" ? "bg-[#eeedff] font-semibold text-[#3730d8]" : "text-slate-500"}`}
            >
              <Grid2X2 className="size-4" /> Grid view
            </button>
          </div>
        </div>

        {folders.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {folders.map((item) => (
              <Link
                key={item.path}
                href={`/dashboard/media?folder=${encodeURIComponent(item.path)}`}
                className="relative flex min-h-[56px] items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 text-sm shadow-sm transition-colors hover:border-[#a7a3ff]"
              >
                <input
                  type="checkbox"
                  aria-label={`Select folder ${item.name}`}
                  onClick={(event) => event.preventDefault()}
                  className="size-5 rounded border-slate-300 accent-[#4a45ff]"
                />
                <Folder className="size-5 fill-slate-500 text-slate-500" />
                <span className="truncate font-medium">{item.name}</span>
                <span className="ml-auto text-slate-400">...</span>
              </Link>
            ))}
          </div>
        ) : null}

        <div
          onDragEnter={fileUploadActions.handleDragEnter}
          onDragLeave={fileUploadActions.handleDragLeave}
          onDragOver={fileUploadActions.handleDragOver}
          onDrop={fileUploadActions.handleDrop}
          className={
            `${view === "grid"
              ? "mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5"
              : "mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white"}${fileUploadState.isDragging ? " outline outline-2 outline-primary outline-offset-2" : ""}`
          }
        >
          {assetsQuery.isLoading ? (
            view === "grid" ? (
              <div
                role="status"
                aria-label="Loading media"
                className="col-span-full grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5"
              >
                {Array.from({ length: 10 }, (_, index) => (
                  <div
                    key={index}
                    aria-hidden="true"
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <Skeleton className="aspect-[1.6] rounded-none" />
                    <div className="flex h-14 items-center gap-2 px-3">
                      <Skeleton className="size-4 shrink-0 rounded-sm" />
                      <Skeleton className="h-3.5 w-3/4" />
                    </div>
                  </div>
                ))}
                <span className="sr-only">Loading media…</span>
              </div>
            ) : (
              <div role="status" aria-label="Loading media" className="space-y-3 p-4">
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} aria-hidden="true" className="flex items-center gap-4">
                    <Skeleton className="size-10 shrink-0 rounded-md" />
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-4 w-1/5" />
                    <Skeleton className="ml-auto h-4 w-16" />
                  </div>
                ))}
                <span className="sr-only">Loading media…</span>
              </div>
            )
          ) : view === "grid" ? (
            visibleAssets.map((asset) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                onOpen={() => setSelectedAsset(asset)}
                selected={selectedIds.includes(asset.id)}
                onToggle={() => toggleSelected(asset.id)}
                onReplace={() => { setReplaceTarget(asset.id); replaceInputRef.current?.click(); }}
                onMove={() => openMoveDialog([asset.id])}
              />
            ))
          ) : (
            <AssetTable
              assets={visibleAssets}
              folders={folders}
              onOpen={setSelectedAsset}
              selectedIds={selectedIds}
              onToggle={toggleSelected}
              onReplace={(id) => { setReplaceTarget(id); replaceInputRef.current?.click(); }}
              onMove={(id) => openMoveDialog([id])}
            />
          )}
          {assetsQuery.isError ? (
            <div role="alert" className="col-span-full flex flex-wrap items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-10 text-center text-sm text-destructive">
              <span>Media could not be loaded. {assetsQuery.error.message}</span>
              <Button type="button" variant="outline" className="bg-white" onClick={() => void assetsQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : null}
          {!assetsQuery.isLoading && !assetsQuery.isError && visibleAssets.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white px-6 py-16 text-center text-sm text-slate-500">
              No assets found in this location.
            </div>
          ) : null}
        </div>
        <div
          ref={loadMoreRef}
          className="flex min-h-16 items-center justify-center"
        >
          {assetsQuery.isFetchingNextPage ? (
            <span className="text-sm text-slate-500">
              Loading more assets...
            </span>
          ) : assetsQuery.hasNextPage ? (
            <span className="text-xs text-slate-400">Scroll to load more</span>
          ) : visibleAssets.length > 0 ? (
            <span className="text-xs text-slate-400">
              You have reached the end
            </span>
          ) : null}
        </div>
        {fileUploadState.errors.length > 0 ? (
          <p role="alert" className="mt-4 text-sm text-destructive">{fileUploadState.errors.join(" ")}</p>
        ) : null}
        {uploadItems.length > 0 || duplicateNotice ? <div className="mt-6">
          <AssetUploadProgress
            items={uploadItems}
            onRetry={retryUpload}
            onDismiss={dismissUpload}
            onClearFinished={clearFinishedUploads}
            notice={duplicateNotice}
          />
        </div> : null}
        <AssetDetailsSheet
          asset={selectedAsset}
          open={Boolean(selectedAsset)}
          onOpenChange={(open) => {
            if (!open) setSelectedAsset(null);
          }}
        />
        <Dialog open={createFolderOpen} onOpenChange={setCreateFolderOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create folder</DialogTitle>
              <DialogDescription>
                {folder ? `Create a folder inside ${folderName(folder)}.` : "Create a folder in Home."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitCreateFolder} className="grid gap-4">
              <label className="grid gap-2 text-sm font-medium" htmlFor="new-media-folder">
                Folder name
                <Input
                  id="new-media-folder"
                  autoFocus
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  placeholder="e.g. Course materials"
                  maxLength={100}
                  required
                />
              </label>
              {createFolderMutation.isError ? (
                <p className="text-sm text-destructive">{createFolderMutation.error.message}</p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateFolderOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!newFolderName.trim() || createFolderMutation.isPending}>
                  {createFolderMutation.isPending ? "Creating…" : "Create folder"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        <Dialog open={moveFolderOpen} onOpenChange={setMoveFolderOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Move {moveIds.length === 1 ? "file" : `${moveIds.length} files`}</DialogTitle>
              <DialogDescription>Choose where these files should be stored.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submitMove} className="grid gap-4">
              <div className="grid gap-2 text-sm font-medium">
                Destination folder
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button type="button" variant="outline" className="w-full justify-between font-normal" />}>
                    {moveFolder || "Home"}
                    <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-[var(--anchor-width)]">
                    <DropdownMenuRadioGroup value={moveFolder} onValueChange={(value) => setMoveFolder(value ?? "")}>
                      <DropdownMenuRadioItem value="">Home</DropdownMenuRadioItem>
                      {allFolders.map((item) => (
                        <DropdownMenuRadioItem key={item.path} value={item.path}>{item.path}</DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {allFoldersQuery.isError ? (
                <p className="text-sm text-destructive">Available folders could not be loaded. Try again before moving files.</p>
              ) : null}
              {moveMutation.isError ? (
                <p className="text-sm text-destructive">{moveMutation.error.message}</p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setMoveFolderOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={moveMutation.isPending || allFoldersQuery.isLoading || allFoldersQuery.isError}>
                  {moveMutation.isPending ? "Moving…" : "Move"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}

function AssetCard({ asset, onOpen, selected, onToggle, onReplace, onMove }: { asset: Asset; onOpen: () => void; selected: boolean; onToggle: () => void; onReplace: () => void; onMove: () => void }) {
  const deleteAsset = useDeleteAsset();
  const name = folderName(asset.publicId);
  const copy = () => {
    if (typeof navigator !== "undefined")
      navigator.clipboard?.writeText(asset.url);
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = asset.url;
    link.download = name;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.click();
  };
  const remove = () => {
    if (
      window.confirm(
        `Delete "${name}"? This permanently removes the media file.`,
      )
    )
      deleteAsset.mutate(asset.id);
  };
  return (
    <article
      onClick={onOpen}
      className="relative cursor-pointer overflow-visible rounded-lg border border-slate-200 bg-white shadow-sm transition-colors hover:border-primary/50"
    >
      <div className="relative aspect-[1.6] overflow-hidden rounded-t-lg bg-slate-100">
        <input
          type="checkbox"
          aria-label={`Select ${name}`}
          onClick={(event) => event.stopPropagation()}
          className="absolute left-3 top-3 z-10 size-5 rounded border-slate-300 bg-white accent-[#4a45ff]"
        />
        <MediaPreview asset={asset} />
      </div>
      <div className="flex h-14 items-center gap-2 rounded-b-lg border-t border-slate-200 px-3 text-sm">
        {isVideo(asset) ? <FileVideo className="size-4 shrink-0 text-slate-500" /> : <FileImage className="size-4 shrink-0 text-slate-500" />}
        <span className="truncate text-[#334a7d]" title={name}>
          {name}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Asset actions"
            onClick={(event) => event.stopPropagation()}
            className="ml-auto grid size-8 shrink-0 place-items-center rounded outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#4a45ff]/40 data-popup-open:bg-slate-100"
          >
            <MoreHorizontal className="size-4 text-slate-400" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            side="bottom"
            className="w-64 gap-0.5 p-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            <DropdownMenuItem className="gap-3 px-3 py-2.5">
              <RefreshCw className="size-4 text-slate-400" />
              Replace media
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-3 px-3 py-2.5" onClick={copy}>
              <Link2 className="size-4 text-slate-400" />
              Copy link to media
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-3 px-3 py-2.5" onClick={download}>
              <Download className="size-4 text-slate-400" />
              Download media
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-3 px-3 py-2.5" onClick={onMove}>
              <ArrowRight className="size-4 text-slate-400" />
              Move to folder
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              className="gap-3 px-3 py-2.5"
              onClick={remove}
            >
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}
function AssetRow({ asset }: { asset: Asset }) {
  return (
    <div className="flex items-center gap-4 border-b border-slate-100 px-4 py-3 last:border-0">
      <div className="size-12 overflow-hidden rounded bg-slate-100">
        <MediaPreview asset={asset} />
      </div>
      <span className="truncate text-sm">{folderName(asset.publicId)}</span>
      <span className="ml-auto text-xs text-slate-500">
        {asset.format ?? "file"}
      </span>
    </div>
  );
}
function formatDate(value?: string | Date) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}
function formatSize(bytes?: number | null) {
  if (!bytes) return "-";
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)}MB`
    : `${(bytes / 1024).toFixed(1)}KB`;
}
function AssetTable({
  assets,
  folders,
  onOpen,
  selectedIds,
  onToggle,
  onReplace,
  onMove,
}: {
  assets: Asset[];
  folders: AssetFolder[];
  onOpen: (asset: Asset) => void;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onReplace: (id: string) => void;
  onMove: (id: string) => void;
}) {
  const copy = (value: string) => {
    if (typeof navigator !== "undefined") navigator.clipboard?.writeText(value);
  };
  return (
    <div className="min-w-[880px] overflow-visible rounded-lg border border-slate-200 bg-white">
      <div className="grid grid-cols-[44px_minmax(300px,1fr)_155px_155px_90px_48px] items-center gap-2 bg-[#f7f7fa] px-4 py-3 text-[11px] font-medium uppercase tracking-wide text-[#536184]">
        <span>
          <input
            type="checkbox"
            aria-label="Select all assets"
            className="size-5 rounded border-slate-300 accent-[#4a45ff]"
          />
        </span>
        <span>Name</span>
        <span>Creation date</span>
        <span>Last modified</span>
        <span>Size</span>
        <span />
      </div>
      {folders.map((folder) => (
        <TableFolderRow key={folder.path} folder={folder} onCopy={copy} />
      ))}
      {assets.map((asset) => (
        <TableAssetRow
          key={asset.id}
          asset={asset}
          onCopy={copy}
          onOpen={() => onOpen(asset)}
          selected={selectedIds.includes(asset.id)}
          onToggle={() => onToggle(asset.id)}
          onReplace={() => onReplace(asset.id)}
          onMove={() => onMove(asset.id)}
        />
      ))}
    </div>
  );
}
function TableFolderRow({
  folder,
  onCopy,
}: {
  folder: AssetFolder;
  onCopy: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-[44px_minmax(300px,1fr)_155px_155px_90px_48px] items-center gap-2 border-t border-slate-200 px-4 py-3 text-sm text-[#334a7d]">
      <span>
        <input
          type="checkbox"
          aria-label={`Select folder ${folder.name}`}
          className="size-5 rounded border-slate-300 accent-[#4a45ff]"
        />
      </span>
      <Link
        href={`/dashboard/media?folder=${encodeURIComponent(folder.path)}`}
        className="flex items-center gap-3 font-semibold text-[#172554] hover:text-[#3730d8]"
      >
        <Folder className="size-5 fill-slate-500 text-slate-500" />
        {folder.name}
      </Link>
      <span>-</span>
      <span>-</span>
      <span>-</span>
      <ActionButton label={`Actions for folder ${folder.name}`}>
        <DropdownMenuItem
          className="gap-3"
          onClick={() => onCopy(folder.path)}
        >
          <Copy className="size-4" />
          Copy link to folder
        </DropdownMenuItem>
      </ActionButton>
    </div>
  );
}
function TableAssetRow({
  asset,
  onCopy,
  onOpen,
  selected,
  onToggle,
  onReplace,
  onMove,
}: {
  asset: Asset;
  onCopy: (value: string) => void;
  onOpen: () => void;
  selected: boolean;
  onToggle: () => void;
  onReplace: () => void;
  onMove: () => void;
}) {
  const missingMetadata = !asset.alternativeText;
  return (
    <div
      onClick={onOpen}
      className="grid cursor-pointer grid-cols-[44px_minmax(300px,1fr)_155px_155px_90px_48px] items-center gap-2 border-t border-slate-200 px-4 py-3 text-sm text-[#334a7d] hover:bg-[#f8f8ff]"
    >
      <span>
        <input
          type="checkbox"
          aria-label={`Select ${folderName(asset.publicId)}`}
          checked={selected}
          onChange={onToggle}
          onClick={(event) => event.stopPropagation()}
          className="size-5 rounded border-slate-300 accent-[#4a45ff]"
        />
      </span>
      <span className="flex min-w-0 items-center gap-3 font-semibold text-[#172554]">
        {isVideo(asset) ? <FileVideo className="size-5 shrink-0 text-slate-500" /> : <FileImage className="size-5 shrink-0 text-slate-500" />}
        <span className="truncate" title={folderName(asset.publicId)}>
          {folderName(asset.publicId)}
        </span>
        {missingMetadata ? (
          <span
            title="This asset is missing metadata (caption or alternative text)."
            className="inline-flex shrink-0"
          >
            <Info className="size-4 fill-orange-400 text-white" />
          </span>
        ) : null}
      </span>
      <span>{formatDate(asset.createdAt)}</span>
      <span>{formatDate(asset.createdAt)}</span>
      <span>{formatSize(asset.bytes)}</span>
      <ActionButton
        label={`Actions for ${folderName(asset.publicId)}`}
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem className="gap-3" onClick={onMove}>
          <ArrowRight className="size-4" />
          Move to folder
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-3"
          onClick={() => onCopy(asset.url)}
        >
          <Copy className="size-4" />
          Copy link
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-3"
          onClick={() => onOpen()}
        >
          <Pencil className="size-4" />
          Edit metadata
        </DropdownMenuItem>
      </ActionButton>
    </div>
  );
}
function ActionButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: (event: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <span className="flex justify-end" onClick={onClick}>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={label}
          className="grid size-8 place-items-center rounded outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[#4a45ff]/40 data-popup-open:bg-slate-100"
        >
          <MoreHorizontal className="size-4 text-slate-500" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          side="bottom"
          className="w-52"
          onClick={(event) => event.stopPropagation()}
        >
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
function AssetDetailsSheet({
  asset,
  open,
  onOpenChange,
}: {
  asset: Asset | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const update = useUpdateAsset();
  const remove = useDeleteAsset();
  const [caption, setCaption] = React.useState("");
  const [alternativeText, setAlternativeText] = React.useState("");
  React.useEffect(() => {
    setCaption(asset?.caption ?? "");
    setAlternativeText(asset?.alternativeText ?? "");
    update.reset();
    remove.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset]);
  if (!asset) return null;
  const name = folderName(asset.publicId);
  const location = asset.publicId.split("/").slice(0, -1).join("/") || "Home";
  const copy = () => {
    if (typeof navigator !== "undefined")
      navigator.clipboard?.writeText(asset.url);
  };
  const download = () => {
    const link = document.createElement("a");
    link.href = asset.url;
    link.download = name;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.click();
  };
  const handleDelete = () => {
    if (
      !window.confirm(
        `Delete "${name}"? This permanently removes the media file.`,
      )
    )
      return;
    remove.mutate(asset.id, { onSuccess: () => onOpenChange(false) });
  };
  const handleSave = () => {
    update.mutate({
      id: asset.id,
      alternativeText: alternativeText.trim() || null,
      caption: caption.trim() || null,
    });
  };
  const dirty =
    caption !== (asset.caption ?? "") ||
    alternativeText !== (asset.alternativeText ?? "");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto border-l border-slate-200 bg-white p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-slate-200 px-6 py-5 pr-14">
          <SheetTitle className="flex min-w-0 items-center gap-3 text-base text-slate-700">
            {isVideo(asset) ? <FileVideo className="size-5 shrink-0 text-slate-600" /> : <FileImage className="size-5 shrink-0 text-slate-600" />}
            <span className="truncate">{name}</span>
            <Link2 className="ml-auto size-5 shrink-0 text-slate-500" />
          </SheetTitle>
        </SheetHeader>
        <div className="bg-[linear-gradient(45deg,#f1f1f1_25%,transparent_25%),linear-gradient(-45deg,#f1f1f1_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f1f1f1_75%),linear-gradient(-45deg,transparent_75%,#f1f1f1_75%)] bg-[length:18px_18px] bg-[position:0_0,0_9px,9px_-9px,-9px_0px] p-8">
          <div className="mx-auto aspect-[1.35] max-w-[260px]">
            <MediaPreview asset={asset} controls />
          </div>
        </div>
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-700">File info</h2>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 bg-[#f7f7fa] p-6 text-sm">
            <InfoField
              label="Creation date"
              value={formatDate(asset.createdAt)}
            />
            <InfoField
              label="Last updated"
              value={formatDate(asset.createdAt)}
            />
            <InfoField label="Created by" value="—" />
            <InfoField label="Size" value={formatSize(asset.bytes)} />
            <InfoField
              label="Dimensions"
              value={
                asset.width && asset.height
                  ? `${asset.width} × ${asset.height}`
                  : "—"
              }
            />
            <InfoField label="Extension" value={asset.format ?? "—"} />
            <InfoField label="Asset ID" value={asset.id} />
          </div>
        </div>
        <div className="space-y-4 px-6 py-5">
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1">File name <span className="text-destructive">*</span></span>
            <Input value={name} readOnly />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            <span className="flex items-center gap-1">Location<span className="text-destructive">*</span></span>
            <div className="flex h-10 items-center justify-between rounded-md border border-slate-200 px-3 text-sm text-slate-600">
              {location}
              <ChevronDown className="size-4 text-slate-400" />
            </div>
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Caption
            <Input
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
            />
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-700">
            Alternative text
            <Input
              value={alternativeText}
              onChange={(event) => setAlternativeText(event.target.value)}
            />
          </label>
        </div>
        <div className="sticky bottom-0 z-10 border-t border-slate-200 bg-white">
          {update.isError || remove.isError ? (
            <p className="px-6 pt-3 text-sm text-destructive">
              {(update.error ?? remove.error) instanceof Error
                ? ((update.error ?? remove.error) as Error).message
                : "The action failed. Please try again."}
            </p>
          ) : null}
          {update.isSuccess ? (
            <p className="px-6 pt-3 text-sm text-primary">
              Changes saved.
            </p>
          ) : null}
          <SheetFooter className="flex-row px-6 py-4">
            <Button
              type="button"
              variant="outline"
              aria-label="Delete media"
              title="Delete media"
              disabled={remove.isPending}
              onClick={handleDelete}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-label="Copy link to media"
              title="Copy link to media"
              onClick={copy}
            >
              <Link2 className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              aria-label="Download media"
              title="Download media"
              onClick={download}
            >
              <Download className="size-4" />
            </Button>
            <Button
              type="button"
              disabled={!dirty || update.isPending}
              onClick={handleSave}
              className="ml-auto"
            >
              {update.isPending ? "Saving…" : "Save changes"}
            </Button>
          </SheetFooter>
        </div>
      </SheetContent>
    </Sheet>
  );
}
function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm text-slate-600">{value}</p>
    </div>
  );
}
function MediaPreview({ asset, controls = false }: { asset: Asset; controls?: boolean }) {
  return isVideo(asset) ? (
    <video src={asset.url} autoPlay loop muted controls={controls} playsInline className="size-full object-contain" />
  ) : (
    <img
      src={asset.url}
      alt={asset.alternativeText ?? folderName(asset.publicId)}
      className="size-full object-contain"
    />
  );
}
