"use client";

import * as React from "react";
import Link from "next/link";
import { Select } from "@base-ui/react/select";
import { Tabs } from "@base-ui/react/tabs";
import { BookOpen, Check, ChevronDown, ExternalLink, Plus, Save, Trash2 } from "lucide-react";
import { useCatalogOptions, useCreateTaxonomy, useLinkCourseToProgram, useProgramCourses, useUpdateCatalogItem } from "@/features/catalog";
import type { CatalogItem, CatalogItemInput } from "@/features/catalog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { slugify } from "@/lib/slugify";
import { AssetPicker } from "@/components/website-content/asset-picker";
import { catalogPresentationSchema, type CatalogPresentation } from "@/lib/content/catalog-schemas";
import { ProgramCohortsPanel } from "@/components/cohorts/program-cohorts-panel";

type EditableRow = Record<string, string>;
type EditableField = { key: string; label: string; placeholder?: string; multiline?: boolean; options?: readonly string[] };

function EditableRows({
  label,
  rows,
  fields,
  onChange,
  onAdd,
}: {
  label: string;
  rows: EditableRow[];
  fields: readonly EditableField[];
  onChange: (rows: EditableRow[]) => void;
  onAdd: () => void;
}) {
  function updateRow(index: number, key: string, value: string) {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
  }

  return (
    <section className="grid gap-3" aria-label={label}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-tight">{label}</h3>
        <Button type="button" size="sm" variant="outline" onClick={onAdd}><Plus /> Add</Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No {label.toLowerCase()} yet. Add the first one.</p>
      ) : (
        <div className="grid divide-y divide-border">
          {rows.map((row, index) => (
            <div key={`${label}-${index}`} className="grid min-w-0 items-end gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {fields.map((field) => (
                  <label key={field.key} className={`grid min-w-0 gap-1.5 ${field.multiline ? "sm:col-span-2" : ""}`}>
                    <span className="text-xs font-medium text-muted-foreground">{field.label}</span>
                    {field.options ? (
                      <Select.Root value={row[field.key] ?? field.options[0]} onValueChange={(value) => updateRow(index, field.key, String(value ?? ""))}>
                        <Select.Trigger aria-label={`${field.label} for ${label} ${index + 1}`} render={<Button variant="outline" className="w-full justify-between font-normal" />}>
                          <Select.Value />
                          <Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon>
                        </Select.Trigger>
                        <Select.Portal>
                          <Select.Positioner className="z-[70] outline-none">
                            <Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground shadow-md">
                              <Select.List className="max-h-60 overflow-y-auto p-1">
                                {field.options.map((option) => <Select.Item key={option} value={option} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"><Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check aria-hidden="true" /></Select.ItemIndicator><Select.ItemText>{option}</Select.ItemText></Select.Item>)}
                              </Select.List>
                            </Select.Popup>
                          </Select.Positioner>
                        </Select.Portal>
                      </Select.Root>
                    ) : field.multiline ? (
                      <Textarea value={row[field.key] ?? ""} onChange={(event) => updateRow(index, field.key, event.target.value)} placeholder={field.placeholder} rows={3} />
                    ) : (
                      <Input value={row[field.key] ?? ""} onChange={(event) => updateRow(index, field.key, event.target.value)} placeholder={field.placeholder} />
                    )}
                  </label>
                ))}
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}><Trash2 className="text-destructive" /></Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function toEditableRows<T extends object>(items: readonly T[]): EditableRow[] {
  return items.map((item) => Object.fromEntries(Object.entries(item).map(([key, value]) => [key, String(value ?? "")])));
}

export function CatalogEditor({ item, onClose, canManage = false, canCreate = false }: { item: CatalogItem; onClose: () => void; canManage?: boolean; canCreate?: boolean }) {
  const isProgram = item.category === "Programs";
  const isCourse = item.category === "Courses";
  const updateMutation = useUpdateCatalogItem();
  const programCoursesQuery = useProgramCourses(isProgram ? item.id : "");
  const linkCourseMutation = useLinkCourseToProgram();
  const createCategoryMutation = useCreateTaxonomy();
  const { data: options, isLoading: optionsLoading, isError: optionsError, refetch: refetchOptions } = useCatalogOptions();
  const [title, setTitle] = React.useState(item.title);
  const [category, setCategory] = React.useState(item.category);
  const [categoryId, setCategoryId] = React.useState(item.categoryId ?? "");
  const [skillIds, setSkillIds] = React.useState<string[]>(item.skills?.map((entry) => entry.skill.id) ?? []);
  const [toolIds, setToolIds] = React.useState<string[]>(item.tools?.map((entry) => entry.tool.id) ?? []);
  const [description, setDescription] = React.useState(item.description ?? "");
  const [provider, setProvider] = React.useState(item.provider ?? "");
  const [subtitle, setSubtitle] = React.useState(item.subtitle ?? "");
  const [instructorLabel, setInstructorLabel] = React.useState(item.instructorLabel ?? "");
  const [format, setFormat] = React.useState(item.format ?? "");
  const [level, setLevel] = React.useState(item.level ?? "");
  const [durationLabel, setDurationLabel] = React.useState(item.durationLabel ?? "");
  const [feeAmount, setFeeAmount] = React.useState(item.feeAmount == null ? "" : String(item.feeAmount));
  const [imageAssetId, setImageAssetId] = React.useState(item.imageAsset?.id ?? "");
  const [imageUrl, setImageUrl] = React.useState(item.imageAsset?.url ?? "");
  const [presentation, setPresentation] = React.useState<CatalogPresentation>(() => item.presentation ?? catalogPresentationSchema.parse({
    stats: item.stats,
    learningOutcomes: item.learningOutcomes,
    details: item.details,
    courseSeries: item.courseSeries,
    courseTestimonials: item.courseTestimonials,
  }));
  const [status, setStatus] = React.useState(item.status);
  const [error, setError] = React.useState<string | null>(null);
  const [showCategoryDialog, setShowCategoryDialog] = React.useState(false);
  const [newCategoryName, setNewCategoryName] = React.useState("");
  const [courseToLink, setCourseToLink] = React.useState("");
  const linkedCourses = programCoursesQuery.data?.data.linkedCourses ?? item.relatedCourses ?? [];
  const availableCourses = programCoursesQuery.data?.data.availableCourses ?? [];

  function submitCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newCategoryName.trim();
    const slug = slugify(name);
    if (!name || !slug) return;
    createCategoryMutation.mutate({ type: "category", input: { name, slug } }, {
      onSuccess: ({ data: createdCategory }) => {
        setCategoryId(createdCategory.id);
        setCategory(createdCategory.name);
        setNewCategoryName("");
        setShowCategoryDialog(false);
      },
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const cleanedPresentation = catalogPresentationSchema.parse({
        stats: presentation.stats.filter((row) => row.label.trim() || row.value.trim() || row.detail.trim()),
        learningOutcomes: presentation.learningOutcomes.filter((row) => row.value.trim()),
        details: presentation.details.filter((row) => row.title.trim() || row.detail.trim()),
        courseSeries: presentation.courseSeries.filter((row) => row.title.trim() || row.description.trim() || row.duration.trim()),
        courseTestimonials: presentation.courseTestimonials.filter((row) => row.name.trim() || row.quote.trim()),
      });
      const input: CatalogItemInput & { id: string } = {
        id: item.id,
        title: title.trim(),
        slug: item.slug || slugify(title),
        category: category.trim(),
        categoryId: isProgram ? null : categoryId || null,
        ...(isProgram ? {} : { skillIds, toolIds }),
        description: description.trim() || null,
        provider: provider.trim() || null,
        subtitle: subtitle.trim() || null,
        instructorLabel: instructorLabel.trim() || null,
        format: format.trim() || null,
        level: level.trim() || null,
        durationLabel: durationLabel.trim() || null,
        feeAmount: feeAmount.trim() ? Number(feeAmount) : null,
        feeCurrency: item.feeCurrency || "RWF",
        imageAssetId: imageAssetId || null,
        ...cleanedPresentation,
        status,
      };
      setError(null);
      updateMutation.mutate(input, { onSuccess: onClose, onError: (mutationError) => setError(mutationError.message) });
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Check the catalog fields.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] !w-[calc(100vw-2rem)] !max-w-[960px] overflow-x-hidden overflow-y-auto p-6 sm:p-7">
        <DialogHeader><DialogTitle>{isProgram ? "Edit program" : isCourse ? "Edit course page" : "Edit catalog item"}</DialogTitle><DialogDescription>{isProgram ? "Update this program. Manage its courses from the Courses area." : isCourse ? "Update course details and the sections shown on the public page." : "Update this catalog item and its workflow state."}</DialogDescription></DialogHeader>

        <form onSubmit={submit} className="grid min-w-0 gap-5 lg:grid-cols-2">
          <label className="grid min-w-0 gap-2"><Label htmlFor="edit-title">Title</Label><Input id="edit-title" value={title} onChange={(event) => setTitle(event.target.value)} required /></label>
          {isProgram ? (
            <div className="grid min-w-0 gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-foreground">Type</p>
              <div className="flex min-h-9 items-center rounded-md border border-border bg-muted/30 px-3 text-sm font-medium">Program</div>
            </div>
          ) : <div className="grid min-w-0 gap-2">
            <div className="flex items-center justify-between gap-2"><Label htmlFor="edit-category">Category</Label><Button type="button" size="sm" variant="outline" onClick={() => { createCategoryMutation.reset(); setNewCategoryName(""); setShowCategoryDialog(true); }}><Plus /> Add category</Button></div>
            {optionsLoading ? <Skeleton className="h-8 w-full" aria-label="Loading categories" /> : optionsError ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive"><span>Categories could not be loaded.</span><Button type="button" variant="outline" size="sm" onClick={() => void refetchOptions()}>Retry</Button></div> : options?.categories.length ? (
              <Select.Root value={categoryId || null} onValueChange={(value) => { const selected = options.categories.find((entry) => entry.id === value); setCategoryId(value ?? ""); setCategory(selected?.name ?? category); }}>
                <Select.Trigger id="edit-category" aria-label="Category" render={<Button variant="outline" className="w-full justify-between font-normal" />}>
                  <Select.Value placeholder="Select category">
                    {(value: string | null) => options.categories.find((entry) => entry.id === value)?.name ?? "Select category"}
                  </Select.Value>
                  <Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner className="z-[60] outline-none">
                    <Select.Popup className="min-w-[var(--anchor-width)] max-h-[min(60vh,20rem)] overflow-y-auto overscroll-contain border border-border bg-popover text-popover-foreground shadow-md">
                      <Select.List className="p-1">
                        {options.categories.map((entry) => <Select.Item key={entry.id} value={entry.id} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"><Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check className="size-4" aria-hidden="true" /></Select.ItemIndicator><Select.ItemText>{entry.name}</Select.ItemText></Select.Item>)}
                      </Select.List>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            ) : <p className="text-sm text-muted-foreground">No categories yet. Add one to organize this item.</p>}
          </div>}
          <label className="grid min-w-0 gap-2"><Label htmlFor="edit-provider">Provider</Label><Input id="edit-provider" value={provider} onChange={(event) => setProvider(event.target.value)} /></label>
          {!isProgram ? <>
            <fieldset className="grid min-w-0 gap-2"><legend className="text-xs font-bold uppercase tracking-[0.14em] text-foreground">Skills</legend><div className="grid max-h-32 gap-2 overflow-y-auto rounded-md border border-input p-3 sm:grid-cols-2">{options?.skills.length ? options.skills.map((entry) => <label key={entry.id} className="flex items-center gap-2 text-sm"><Checkbox checked={skillIds.includes(entry.id)} onCheckedChange={(checked) => setSkillIds((current) => checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} />{entry.name}</label>) : <span className="text-xs text-muted-foreground">No skills configured.</span>}</div></fieldset>
            <fieldset className="grid min-w-0 gap-2"><legend className="text-xs font-bold uppercase tracking-[0.14em] text-foreground">Tools</legend><div className="grid max-h-32 gap-2 overflow-y-auto rounded-md border border-input p-3 sm:grid-cols-2">{options?.tools.length ? options.tools.map((entry) => <label key={entry.id} className="flex items-center gap-2 text-sm"><Checkbox checked={toolIds.includes(entry.id)} onCheckedChange={(checked) => setToolIds((current) => checked ? [...current, entry.id] : current.filter((id) => id !== entry.id))} />{entry.name}</label>) : <span className="text-xs text-muted-foreground">No tools configured.</span>}</div></fieldset>
          </> : null}
          <label className="grid min-w-0 gap-2"><Label htmlFor="edit-duration">Duration label</Label><Input id="edit-duration" value={durationLabel} onChange={(event) => setDurationLabel(event.target.value)} placeholder="1–2 months" /></label>
          <label className="grid min-w-0 gap-2"><Label htmlFor="edit-fee">{isProgram ? "Program application fee (RWF)" : "Course fee override (RWF)"}</Label><Input id="edit-fee" type="number" min="0" step="1" inputMode="numeric" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} placeholder={isProgram ? "No fee required" : "Inherit program fee"} /><span className="text-xs text-muted-foreground">{isProgram ? "Applicants to courses in this program will be quoted this amount." : "Leave blank to use the program fee. Set 0 to waive the course fee."}</span></label>
          <label className="grid gap-2 lg:col-span-2"><Label htmlFor="edit-description">Description</Label><Textarea id="edit-description" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <label className="grid min-w-0 gap-2"><Label htmlFor="edit-status">Status</Label><Select.Root value={status} onValueChange={(value) => { if (value) setStatus(value as CatalogItem["status"]); }}><Select.Trigger id="edit-status" aria-label="Status" render={<Button variant="outline" className="w-full justify-between font-normal" />}><Select.Value>{(value: string | null) => value ? value.charAt(0) + value.slice(1).toLowerCase() : "Select status"}</Select.Value><Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon></Select.Trigger><Select.Portal><Select.Positioner className="z-[60] outline-none"><Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground shadow-md"><Select.List className="max-h-60 overflow-y-auto p-1">{(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((value) => <Select.Item key={value} value={value} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"><Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check className="size-4" aria-hidden="true" /></Select.ItemIndicator><Select.ItemText>{value.charAt(0) + value.slice(1).toLowerCase()}</Select.ItemText></Select.Item>)}</Select.List></Select.Popup></Select.Positioner></Select.Portal></Select.Root></label>
          {isProgram ? (
            <section className="grid min-w-0 gap-3 lg:col-span-2" aria-labelledby="program-courses-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 id="program-courses-heading" className="text-sm font-semibold">Courses in this program <span className="text-muted-foreground">({linkedCourses.length})</span></h3>
                  <p className="mt-1 text-sm text-muted-foreground">Courses are linked to this program when they’re created.</p>
                </div>
                <Button type="button" variant="outline" nativeButton={false} render={<Link href="/dashboard/courses" />}>
                  <BookOpen className="size-4" /> Manage courses
                </Button>
              </div>
              {programCoursesQuery.isError ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                  <span>Could not load this program’s courses.</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => void programCoursesQuery.refetch()}>Retry</Button>
                </div>
              ) : programCoursesQuery.isLoading ? (
                <div className="grid gap-2 sm:grid-cols-2" role="status" aria-label="Loading program courses">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : linkedCourses.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {linkedCourses.map((course) => (
                    <li key={course.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium" title={course.title}>{course.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[course.level, course.durationWeeks ? `${course.durationWeeks} weeks` : null, course.status.toLowerCase().replaceAll("_", " ")].filter(Boolean).join(" | ")}
                        </p>
                      </div>
                      <Link href={`/dashboard/courses/${course.id}`} aria-label={`Open ${course.title}`} className="shrink-0 text-muted-foreground transition-colors hover:text-foreground">
                        <ExternalLink className="size-4" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
                  <p className="text-sm text-muted-foreground">No courses are linked to this program yet.</p>
                </div>
              )}
              {!programCoursesQuery.isError && !programCoursesQuery.isLoading && canManage ? (
                availableCourses.length ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Select.Root value={courseToLink || null} onValueChange={(value) => setCourseToLink(value ?? "")}>
                      <Select.Trigger aria-label="Choose an existing course to link" render={<Button variant="outline" className="w-full justify-between font-normal sm:flex-1" />}>
                        <Select.Value placeholder="Select an unassigned course">
                          {(value: string | null) => availableCourses.find((course) => course.id === value)?.title ?? "Select an unassigned course"}
                        </Select.Value>
                        <Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon>
                      </Select.Trigger>
                      <Select.Portal>
                        <Select.Positioner className="z-[60] outline-none">
                          <Select.Popup className="min-w-[var(--anchor-width)] max-h-[min(60vh,20rem)] overflow-y-auto overscroll-contain border border-border bg-popover text-popover-foreground shadow-md">
                            <Select.List className="p-1">
                              {availableCourses.map((course) => (
                                <Select.Item key={course.id} value={course.id} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground">
                                  <Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check className="size-4" aria-hidden="true" /></Select.ItemIndicator>
                                  <Select.ItemText>{course.title}</Select.ItemText>
                                </Select.Item>
                              ))}
                            </Select.List>
                          </Select.Popup>
                        </Select.Positioner>
                      </Select.Portal>
                    </Select.Root>
                    <Button
                      type="button"
                      disabled={!courseToLink || linkCourseMutation.isPending}
                      onClick={() => linkCourseMutation.mutate({ programId: item.id, courseId: courseToLink }, { onSuccess: () => setCourseToLink("") })}
                    >
                      <Plus className="size-4" />
                      {linkCourseMutation.isPending ? "Linking..." : "Link course"}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border px-4 py-3">
                    <p className="text-sm text-muted-foreground">No unassigned courses are available.</p>
                    {canCreate ? <Button type="button" size="sm" variant="outline" nativeButton={false} render={<Link href="/dashboard/courses" />}>Create a course</Button> : null}
                  </div>
                )
              ) : null}
              {linkCourseMutation.isError ? <p role="alert" className="text-sm text-destructive">{linkCourseMutation.error.message}</p> : null}
            </section>
          ) : null}
          {isCourse ? <Tabs.Root defaultValue="about" className="grid min-w-0 gap-4 lg:col-span-2">
            <div className="min-w-0 overflow-x-auto"><Tabs.List aria-label="Public course page sections" className="flex min-w-max gap-1 border-b border-border">{(["about", "outcomes", "courses", "testimonials", "reviews"] as const).map((tab) => <Tabs.Tab key={tab} value={tab} className="shrink-0 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active]:border-primary data-[active]:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{tab.charAt(0).toUpperCase() + tab.slice(1)}</Tabs.Tab>)}</Tabs.List></div>
            <Tabs.Panel value="about" className="grid min-w-0 gap-5 outline-none">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2"><label className="grid min-w-0 gap-2 sm:col-span-2"><Label htmlFor="edit-subtitle">Introduction</Label><Textarea id="edit-subtitle" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} rows={2} /></label><label className="grid min-w-0 gap-2"><Label htmlFor="edit-instructor">Instructor</Label><Input id="edit-instructor" value={instructorLabel} onChange={(event) => setInstructorLabel(event.target.value)} /></label><label className="grid min-w-0 gap-2"><Label htmlFor="edit-format">Format</Label><Input id="edit-format" value={format} onChange={(event) => setFormat(event.target.value)} /></label><label className="grid min-w-0 gap-2"><Label htmlFor="edit-level">Level</Label><Input id="edit-level" value={level} onChange={(event) => setLevel(event.target.value)} /></label><div className="grid min-w-0 gap-2 sm:col-span-2"><Label>Course image</Label><AssetPicker value={imageUrl} onChange={(url, asset) => { setImageUrl(url); setImageAssetId(asset?.id ?? ""); }} disabled={updateMutation.isPending} /></div></div>
              <EditableRows label="Course stats" fields={[{ key: "label", label: "Label", placeholder: "e.g. Learning format" }, { key: "value", label: "Value", placeholder: "e.g. 12 weeks" }, { key: "detail", label: "Supporting detail", placeholder: "Short supporting note" }]} rows={toEditableRows(presentation.stats)} onChange={(rows) => setPresentation((current) => ({ ...current, stats: rows as unknown as CatalogPresentation["stats"] }))} onAdd={() => setPresentation((current) => ({ ...current, stats: [...current.stats, { label: "", value: "", detail: "" }] }))} />
            </Tabs.Panel>
            <Tabs.Panel value="outcomes" className="grid min-w-0 gap-4 outline-none"><p className="text-sm text-muted-foreground">Manage the learning outcomes and completion-benefit cards shown on the public course page.</p><EditableRows label="Learning outcomes" fields={[{ key: "value", label: "Outcome", placeholder: "What learners will be able to do" }]} rows={toEditableRows(presentation.learningOutcomes)} onChange={(rows) => setPresentation((current) => ({ ...current, learningOutcomes: rows as unknown as CatalogPresentation["learningOutcomes"] }))} onAdd={() => setPresentation((current) => ({ ...current, learningOutcomes: [...current.learningOutcomes, { value: "" }] }))} /><EditableRows label="Outcome details" fields={[{ key: "title", label: "Title", placeholder: "e.g. Shareable certificate" }, { key: "icon", label: "Icon", options: ["certificate", "language", "schedule", "access"] }, { key: "detail", label: "Description", placeholder: "Explain the benefit", multiline: true }]} rows={toEditableRows(presentation.details)} onChange={(rows) => setPresentation((current) => ({ ...current, details: rows as unknown as CatalogPresentation["details"] }))} onAdd={() => setPresentation((current) => ({ ...current, details: [...current.details, { title: "", detail: "", icon: "certificate" }] }))} /></Tabs.Panel>
            <Tabs.Panel value="courses" className="grid min-w-0 gap-4 outline-none"><p className="text-sm text-muted-foreground">Manage the public course-series stages. LMS lessons remain managed inside the course.</p><EditableRows label="Course stages" fields={[{ key: "title", label: "Stage title", placeholder: "e.g. Foundations" }, { key: "duration", label: "Duration", placeholder: "e.g. 3 weeks" }, { key: "description", label: "Description", placeholder: "What this stage covers", multiline: true }]} rows={toEditableRows(presentation.courseSeries)} onChange={(rows) => setPresentation((current) => ({ ...current, courseSeries: rows as unknown as CatalogPresentation["courseSeries"] }))} onAdd={() => setPresentation((current) => ({ ...current, courseSeries: [...current.courseSeries, { title: "", description: "", duration: "" }] }))} /></Tabs.Panel>
            <Tabs.Panel value="testimonials" className="grid min-w-0 gap-4 outline-none"><p className="text-sm text-muted-foreground">Editorial testimonials are managed here. Learner-submitted reviews are moderated separately.</p><EditableRows label="Testimonials" fields={[{ key: "name", label: "Learner name", placeholder: "Name shown publicly" }, { key: "initials", label: "Initials", placeholder: "e.g. AN" }, { key: "quote", label: "Quote", placeholder: "Approved testimonial", multiline: true }]} rows={toEditableRows(presentation.courseTestimonials)} onChange={(rows) => setPresentation((current) => ({ ...current, courseTestimonials: rows as unknown as CatalogPresentation["courseTestimonials"] }))} onAdd={() => setPresentation((current) => ({ ...current, courseTestimonials: [...current.courseTestimonials, { initials: "", name: "", quote: "" }] }))} /></Tabs.Panel>
            <Tabs.Panel value="reviews" className="grid min-w-0 gap-3 outline-none"><h3 className="text-sm font-semibold tracking-tight">Learner reviews</h3><p className="text-sm text-muted-foreground">Reviews and ratings come from learner submissions. Approve or reject them in Course feedback; the public page should use published reviews and calculate the average rating.</p><a href="/dashboard/course-feedback" className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">Open Course feedback</a></Tabs.Panel>
          </Tabs.Root> : null}
          {error ? <p className="lg:col-span-2 text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2 lg:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={updateMutation.isPending}><Save className="size-4" />{updateMutation.isPending ? "Saving…" : "Save changes"}</Button></div>
        </form>
        {isProgram ? <ProgramCohortsPanel programId={item.id} canManage={canManage} /> : null}
      </DialogContent>
      <Dialog open={showCategoryDialog} onOpenChange={setShowCategoryDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add category</DialogTitle><DialogDescription>Create a category without leaving this item.</DialogDescription></DialogHeader>
          <form onSubmit={submitCategory} className="grid gap-4">
            <label className="grid gap-2"><Label htmlFor="new-category-name">Category name</Label><Input id="new-category-name" autoFocus value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} placeholder="e.g. Data Science & AI" required /></label>
            {createCategoryMutation.isError ? <p role="alert" className="text-sm text-destructive">{createCategoryMutation.error.message}</p> : null}
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setShowCategoryDialog(false)}>Cancel</Button><Button type="submit" disabled={createCategoryMutation.isPending}>{createCategoryMutation.isPending ? "Adding…" : "Add category"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
