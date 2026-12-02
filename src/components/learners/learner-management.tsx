"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select } from "@base-ui/react/select";
import { gsap } from "gsap";
import { AlertCircle, BadgeCheck, Check, ChevronDown, CreditCard, Download, Eye, GraduationCap, Link2, RotateCcw, Search, Upload, UserCheck, UserPlus, UsersRound } from "lucide-react";
import { ApplicationFileViewer } from "@/components/applications/application-file-viewer";
import { Badge } from "@/components/reui/badge";
import { CsvExportButton } from "@/components/shared/csv-export-button";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ReusableDataTable, type ReusableDataTableColumn } from "@/components/shared/reusable-data-table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { uploadImportFile } from "@/lib/data-transfer";
import type { getLearnerManagementOptions, getLearnerRecordDetails, listLearnerRecords } from "@/lib/services/learner-service";

type Learner = Awaited<ReturnType<typeof listLearnerRecords>>[number];
type LearnerDetails = NonNullable<Awaited<ReturnType<typeof getLearnerRecordDetails>>>;
type Options = Awaited<ReturnType<typeof getLearnerManagementOptions>>;
type ImportPreview = { total: number; ready: number; duplicates: number; invalid: number; rows: Array<{ rowNumber: number; firstName: string; lastName: string; email: string | null; errors: string[]; duplicate: boolean }> };
type SheetActions = NonNullable<NonNullable<React.ComponentProps<typeof Sheet>["actionsRef"]>["current"]>;

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function SelectField({ label, value, placeholder, options, onChange, disabled }: { label: string; value: string; placeholder: string; options: Array<{ id: string; title: string }>; onChange: (value: string) => void; disabled?: boolean }) {
  const id = React.useId();
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select.Root value={value || null} onValueChange={(next) => onChange(next ?? "")} disabled={disabled}>
        <Select.Trigger id={id} render={<Button type="button" variant="outline" disabled={disabled} className="w-full justify-between font-normal" />}>
          <Select.Value placeholder={placeholder}>
            {(selectedValue: string | null) => options.find((option) => option.id === selectedValue)?.title ?? placeholder}
          </Select.Value>
          <Select.Icon><ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /></Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="z-[60] outline-none">
            <Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground">
              <Select.List className="max-h-60 overflow-y-auto p-1">
                {options.map((option) => (
                  <Select.Item key={option.id} value={option.id} className="relative flex w-full cursor-default items-center py-1.5 pl-8 pr-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground">
                    <Select.ItemIndicator className="absolute left-2 flex size-4 items-center justify-center"><Check className="size-4" aria-hidden="true" /></Select.ItemIndicator>
                    <Select.ItemText>{option.title}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

function LearnerImportDialog({ options, onImported }: { options: Options; onImported: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [programId, setProgramId] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [cohortId, setCohortId] = React.useState("");
  const [preview, setPreview] = React.useState<ImportPreview | null>(null);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const coursesForProgram = options.courses.filter((course) => course.programCourses.some((link) => link.programId === programId));
  const cohortsForCourse = options.cohorts.filter((cohort) => cohort.programId === programId || (!cohort.programId && cohort.courseId === courseId));

  function reset() {
    setFile(null); setPreview(null); setMessage(""); setProgramId(""); setCourseId(""); setCohortId("");
  }

  async function submit(mode: "preview" | "import") {
    if (!file) { setMessage("Choose a spreadsheet to continue."); return; }
    if (mode === "import" && (!programId || !courseId)) { setMessage("Select the program and course for these learners."); return; }
    setBusy(true); setMessage("");
    try {
      const payload = await uploadImportFile<{ preview?: ImportPreview; imported?: number; skipped?: number; duplicates?: number; invalid?: number }>({
        endpoint: "/api/admin/learners/import",
        file,
        mode,
        fields: { programId, courseId, cohortId },
      });
      if (mode === "preview") {
        if (!payload.preview) throw new Error("The import preview was missing from the response.");
        setPreview(payload.preview);
      }
      else {
        setMessage(`${payload.imported ?? 0} learners imported; ${payload.skipped ?? 0} skipped (${payload.duplicates ?? 0} duplicates, ${payload.invalid ?? 0} invalid).`);
        onImported();
        setTimeout(() => setOpen(false), 900);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The import could not be completed.");
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}><Upload className="size-4" aria-hidden="true" /> Import</Button>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import learners</DialogTitle>
          <DialogDescription>Preview the workbook, skip duplicates, and place new learners in a program course.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="learner-import-file">Excel or CSV file</Label>
            <Input id="learner-import-file" type="file" accept=".xlsx,.xls,.csv" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPreview(null); setMessage(""); }} />
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              Required: first name, last name, and email or student ID. Optional: phone, school.
              <Link className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline" href="/api/admin/learners/import" prefetch={false} download="santech-learners-template.csv">
                <Download className="size-4" aria-hidden="true" /> Download CSV template
              </Link>
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Program" value={programId} placeholder="Select a program" options={options.programs.map((item) => ({ id: item.id, title: item.title }))} onChange={(value) => { setProgramId(value); setCourseId(""); setCohortId(""); }} />
            <SelectField label="Course" value={courseId} placeholder="Select a course" options={coursesForProgram.map((item) => ({ id: item.id, title: item.title }))} disabled={!programId} onChange={(value) => { setCourseId(value); setCohortId(""); }} />
          </div>
          {cohortsForCourse.length ? <SelectField label="Cohort (optional)" value={cohortId} placeholder="No cohort yet" options={cohortsForCourse.map((item) => ({ id: item.id, title: item.name }))} onChange={setCohortId} /> : null}
          {preview ? (
            <section className="grid gap-3" aria-label="Import preview">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[{ label: "Rows", value: preview.total }, { label: "Ready", value: preview.ready }, { label: "Duplicates", value: preview.duplicates }, { label: "Invalid", value: preview.invalid }].map((item) => <div key={item.label} className="grid gap-1"><span className="text-sm text-muted-foreground">{item.label}</span><span className="font-semibold tabular-nums">{item.value}</span></div>)}
              </div>
              <ul className="grid max-h-36 gap-2 overflow-y-auto text-sm" aria-label="Preview issues">
                {preview.rows.filter((row) => row.duplicate || row.errors.length > 0).slice(0, 6).map((row) => <li key={row.rowNumber} className="text-muted-foreground">Row {row.rowNumber}: {row.firstName} {row.lastName} — {row.duplicate ? "already exists" : row.errors.join(", ")}</li>)}
                {preview.rows.every((row) => !row.duplicate && row.errors.length === 0) ? <li className="text-muted-foreground">The first {preview.rows.length} rows look good.</li> : null}
              </ul>
            </section>
          ) : null}
          {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
          {preview ? <Button type="button" onClick={() => void submit("import")} disabled={busy || preview.ready === 0 || !courseId}>{busy ? "Importing…" : `Import ${preview.ready} learners`}</Button> : <Button type="button" onClick={() => void submit("preview")} disabled={busy || !file}>{busy ? "Checking…" : "Preview import"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateLearnerDialog({ options, onCreated, open, onOpenChange }: { options: Options; onCreated: () => void; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [programId, setProgramId] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [cohortId, setCohortId] = React.useState("");
  const courses = options.courses.filter((course) => course.programCourses.some((link) => link.programId === programId));
  const cohorts = options.cohorts.filter((cohort) => cohort.programId === programId || (!cohort.programId && cohort.courseId === courseId));
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch("/api/admin/learners", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, programId, courseId, cohortId }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not add learner.");
      onCreated(); onOpenChange(false); form.reset();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add learner."); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>Add a learner</DialogTitle><DialogDescription>Create a learner record and assign a course. A login account is optional.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="learner-first-name">First name</Label><Input id="learner-first-name" name="firstName" autoComplete="given-name" required /></div>
            <div className="grid gap-2"><Label htmlFor="learner-last-name">Last name</Label><Input id="learner-last-name" name="lastName" autoComplete="family-name" required /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2"><Label htmlFor="learner-email">Email (optional)</Label><Input id="learner-email" name="email" type="email" autoComplete="email" /></div>
            <div className="grid gap-2"><Label htmlFor="learner-phone">Phone (optional)</Label><Input id="learner-phone" name="phone" type="tel" autoComplete="tel" /></div>
            <div className="grid gap-2"><Label htmlFor="learner-student-id">Student ID / reference (optional)</Label><Input id="learner-student-id" name="externalRef" autoComplete="off" /></div>
            <div className="grid gap-2"><Label htmlFor="learner-school">School / organization (optional)</Label><Input id="learner-school" name="schoolName" /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Program" value={programId} placeholder="Select a program" options={options.programs.map((item) => ({ id: item.id, title: item.title }))} onChange={(value) => { setProgramId(value); setCourseId(""); setCohortId(""); }} />
            <SelectField label="Course" value={courseId} placeholder="Select a course" options={courses.map((item) => ({ id: item.id, title: item.title }))} disabled={!programId} onChange={(value) => { setCourseId(value); setCohortId(""); }} />
          </div>
          {cohorts.length ? <SelectField label="Cohort (optional)" value={cohortId} placeholder="No cohort" options={cohorts.map((item) => ({ id: item.id, title: item.name }))} onChange={setCohortId} /> : null}
          {message ? <p role="status" className="text-sm text-destructive">{message}</p> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !courseId}>{busy ? "Saving…" : "Add learner"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LearnerActionsDialog({ learner, options, canManage, canManageCohorts, canReviewPayments, canViewAttendance, canViewGrades, canViewCertificates, onClose, onChanged }: {
  learner: Learner | null;
  options: Options;
  canManage: boolean;
  canManageCohorts: boolean;
  canReviewPayments: boolean;
  canViewAttendance: boolean;
  canViewGrades: boolean;
  canViewCertificates: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [sheetOpen, setSheetOpen] = React.useState(learner !== null);
  const sheetActionsRef = React.useRef<SheetActions | null>(null);
  const sheetPopupRef = React.useRef<HTMLDivElement | null>(null);
  const closingRef = React.useRef(false);
  const forceCloseRef = React.useRef(false);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const [details, setDetails] = React.useState<LearnerDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = React.useState(false);
  const [detailsError, setDetailsError] = React.useState("");
  const [detailsRetry, setDetailsRetry] = React.useState(0);
  const [programId, setProgramId] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [cohortId, setCohortId] = React.useState("");
  const [paymentNote, setPaymentNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [rejectConfirmOpen, setRejectConfirmOpen] = React.useState(false);
  const learnerId = learner?.id;
  const activeLearner = details ?? learner;
  const enrollment = activeLearner?.enrollments[0];
  const application = activeLearner?.applications[0];
  const detailApplication = details?.applications.find((item) => item.id === application?.id);
  const paymentProofFiles = detailApplication?.files.filter((file) => file.category === "PAYMENT_PROOF") ?? [];
  const currentProgramId = enrollment?.course.programCourses[0]?.program.id ?? "";
  const currentCourseUnlinked = Boolean(enrollment && enrollment.course.programCourses.length === 0);
  const coursesForProgram = options.courses.filter((course) => course.programCourses.some((link) => link.programId === programId));
  const cohortsForCourse = options.cohorts.filter((cohort) => cohort.programId === programId || (!cohort.programId && cohort.courseId === courseId));
  const currentCohort = enrollment?.cohort;

  useIsomorphicLayoutEffect(() => {
    if (!learner) {
      closingRef.current = false;
      setSheetOpen(false);
      return;
    }
    if (!closingRef.current) setSheetOpen(true);
  }, [learner?.id]);

  useIsomorphicLayoutEffect(() => {
    const popup = sheetPopupRef.current;
    if (!learner || !popup) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const context = gsap.context(() => {
      if (sheetOpen) {
        if (prefersReducedMotion) {
          gsap.fromTo(popup, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: "power1.out", clearProps: "opacity,visibility" });
        } else {
          gsap.fromTo(popup, { xPercent: 100 }, { xPercent: 0, duration: 0.3, ease: "power3.out", clearProps: "transform" });
        }
        return;
      }

      if (!closingRef.current) return;
      const finishClose = () => {
        closingRef.current = false;
        sheetActionsRef.current?.unmount();
        onCloseRef.current();
      };

      if (prefersReducedMotion) {
        gsap.to(popup, { autoAlpha: 0, duration: 0.15, ease: "power1.in", onComplete: finishClose });
      } else {
        gsap.to(popup, { xPercent: 100, duration: 0.3, ease: "power2.in", onComplete: finishClose });
      }
    }, popup);

    return () => context.revert();
  }, [sheetOpen, learner?.id]);

  function requestClose(force = false) {
    if (busy && !force) return;
    forceCloseRef.current = force;
    sheetActionsRef.current?.close();
  }

  React.useEffect(() => {
    if (!learnerId) {
      setDetails(null);
      setDetailsError("");
      return;
    }
    const controller = new AbortController();
    setDetails(null);
    setDetailsError("");
    setDetailsLoading(true);
    void fetch(`/api/admin/learners/${encodeURIComponent(learnerId)}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { learner?: LearnerDetails; error?: string } | null;
        if (!response.ok || !payload?.learner) throw new Error(payload?.error ?? "Learner details could not be loaded.");
        setDetails(payload.learner);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setDetailsError(cause instanceof Error ? cause.message : "Learner details could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setDetailsLoading(false); });
    return () => controller.abort();
  }, [learnerId, detailsRetry]);

  React.useEffect(() => {
    setProgramId(currentProgramId);
    setCourseId(enrollment?.course.id ?? "");
    setCohortId(enrollment?.cohort?.id ?? "");
    setPaymentNote(detailApplication?.paymentReviewNote ?? "");
    setMessage("");
    setRejectConfirmOpen(false);
  }, [learner?.id, enrollment?.course.id, enrollment?.cohort?.id, currentProgramId, detailApplication?.paymentReviewNote]);

  async function runAction(url: string, method: "PATCH" | "POST", body?: Record<string, string | null>) {
    if (!learner || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "The change could not be saved.");
      onChanged();
      requestClose(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function savePlacement() {
    if (!learner) return;
    const body: Record<string, string | null> = {};
    if (canManage) {
      body.programId = programId;
      body.courseId = courseId;
    }
    if (canManageCohorts) body.cohortId = cohortId || null;
    await runAction(`/api/admin/learners/${learner.id}`, "PATCH", body);
  }

  async function reviewPayment(status: "VERIFIED" | "REJECTED") {
    if (!application) return;
    await runAction(`/api/admin/applications/${application.id}/payment`, "PATCH", {
      status,
      ...(paymentNote.trim() ? { note: paymentNote.trim() } : {}),
    });
  }

  return (
    <Sheet
      open={sheetOpen}
      actionsRef={sheetActionsRef}
      onOpenChange={(open, eventDetails) => {
        if (open) {
          closingRef.current = false;
          setSheetOpen(true);
          return;
        }
        if (busy && !forceCloseRef.current) return;
        forceCloseRef.current = false;
        eventDetails.preventUnmountOnClose();
        closingRef.current = true;
        setSheetOpen(false);
      }}
    >
      {learner ? (
        <SheetContent
          ref={sheetPopupRef}
          side="right"
          className="data-[side=right]:w-screen data-[side=right]:sm:w-[92vw] data-[side=right]:max-w-none data-[side=right]:sm:max-w-7xl data-[side=right]:transition-none data-[side=right]:data-starting-style:translate-x-0 data-[side=right]:data-ending-style:translate-x-0"
        >
          <SheetHeader>
            <SheetTitle>{learner.firstName} {learner.lastName}</SheetTitle>
            <SheetDescription>{learner.email ?? learner.externalRef ?? "Learner record"} · Learner profile and training history.</SheetDescription>
          </SheetHeader>
          <div className="@container min-h-0 flex-1 overflow-y-auto">
          <div className="grid gap-6 px-4 pb-4">
          {!detailsLoading && detailsError ? <div role="alert" className="grid justify-items-center gap-3 text-center"><AlertCircle className="size-6 text-destructive" aria-hidden="true" /><p className="text-sm text-muted-foreground">{detailsError}</p><Button type="button" variant="outline" onClick={() => setDetailsRetry((count) => count + 1)}><RotateCcw aria-hidden="true" /> Try again</Button></div> : null}
          <div className="grid min-w-0 gap-6 @lg:grid-cols-2">
            <section className="grid min-w-0 content-start gap-4" aria-labelledby="learner-placement-title">
              <div className="grid gap-1"><h3 id="learner-placement-title" className="font-semibold">Program & course</h3><p className="text-sm text-muted-foreground">Assign or update this learner’s latest course placement.</p></div>
              {canManage ? (
                <>
                  {currentCourseUnlinked ? <p className="text-sm text-muted-foreground">This course is not linked to a program yet. Add it to a program in <Link className="font-medium text-primary underline-offset-4 hover:underline" href="/dashboard/programs">Program management</Link> before changing this placement.</p> : null}
                  <SelectField label="Program" value={programId} placeholder="Select a program" options={options.programs.map((item) => ({ id: item.id, title: item.title }))} onChange={(value) => { setProgramId(value); setCourseId(""); setCohortId(""); }} />
                  <SelectField label="Course" value={courseId} placeholder="Select a course" options={coursesForProgram.map((item) => ({ id: item.id, title: item.title }))} disabled={!programId} onChange={(value) => { setCourseId(value); setCohortId(""); }} />
                </>
              ) : <p className="text-sm text-muted-foreground">{enrollment ? `${enrollment.course.programCourses[0]?.program.title ?? "Program not assigned"} · ${enrollment.course.title}` : "No course assigned."}</p>}
              {canManageCohorts ? <SelectField label="Cohort" value={cohortId} placeholder="No cohort assigned" options={cohortsForCourse.map((item) => ({ id: item.id, title: item.name }))} disabled={!courseId} onChange={setCohortId} /> : <p className="text-sm text-muted-foreground">Cohort: {currentCohort?.name ?? "Not assigned"}</p>}
              {(canManage || canManageCohorts) ? <Button type="button" onClick={() => void savePlacement()} disabled={busy || (canManage && (!programId || !courseId))}><UserCheck aria-hidden="true" /> {busy ? "Saving…" : "Save placement"}</Button> : null}
            </section>

            <section className="grid min-w-0 content-start gap-4" aria-labelledby="learner-payment-title">
              <div className="grid gap-1"><h3 id="learner-payment-title" className="font-semibold">Payment</h3><p className="text-sm text-muted-foreground">Review proof without leaving learner management.</p></div>
              {application ? (
                <>
                  <div className="grid min-w-0 justify-items-start gap-1">
                    <Badge variant={application.paymentStatus === "VERIFIED" || application.paymentStatus === "NOT_REQUIRED" ? "success-light" : application.paymentStatus === "REJECTED" ? "destructive-light" : "warning-light"}>{application.paymentStatus.replaceAll("_", " ")}</Badge>
                    <span className="text-sm text-muted-foreground">{application.feeAmount == null ? "Fee not recorded" : application.feeAmount > 0 ? `${application.feeAmount.toLocaleString()} ${application.feeCurrency}` : "No payment required"}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Application: {application.status.replaceAll("_", " ")}</p>
                  {canReviewPayments ? detailsLoading ? <Skeleton className="h-10 w-full" /> : paymentProofFiles.length ? <div className="grid gap-2"><p className="text-sm font-medium">Payment proof</p>{paymentProofFiles.map((file) => <div key={file.id} className="flex flex-wrap items-center justify-between gap-2"><span className="truncate text-sm">{file.name}</span><ApplicationFileViewer file={file} /></div>)}</div> : <p className="text-sm text-muted-foreground">No payment proof uploaded.</p> : <p className="text-sm text-muted-foreground">Payment proof review permission is required to view uploaded files.</p>}
                  {canReviewPayments && application.type === "TRAINING" && application.feeAmount == null ? <Button type="button" variant="outline" onClick={() => void runAction(`/api/admin/applications/${application.id}/fee`, "POST")} disabled={busy}>{busy ? "Setting fee…" : "Set fee from program"}</Button> : null}
                  {canReviewPayments && application.feeAmount != null && application.feeAmount > 0 && application.paymentStatus === "PROOF_SUBMITTED" ? (
                    <div className="grid gap-3">
                      <div className="grid gap-2"><Label htmlFor="learner-payment-note">Review note</Label><Input id="learner-payment-note" value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} placeholder="Optional note if rejecting proof" maxLength={1000} /></div>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" onClick={() => void reviewPayment("VERIFIED")} disabled={busy}><BadgeCheck aria-hidden="true" /> Verify payment</Button>
                        <AlertDialog open={rejectConfirmOpen} onOpenChange={setRejectConfirmOpen}>
                          <AlertDialogTrigger render={<Button type="button" variant="destructive" disabled={busy} />}>Reject proof</AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader><AlertDialogTitle>Reject this payment proof?</AlertDialogTitle><AlertDialogDescription>The applicant will be asked to upload corrected proof. You can include a note in the review field.</AlertDialogDescription></AlertDialogHeader>
                            <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => { setRejectConfirmOpen(false); void reviewPayment("REJECTED"); }}>Reject proof</AlertDialogAction></AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  ) : null}
                </>
              ) : <p className="text-sm text-muted-foreground">No application is linked to this learner record.</p>}
            </section>

            <section className="grid content-start gap-3 sm:col-span-2" aria-labelledby="learner-account-title">
              <div className="grid gap-1"><h3 id="learner-account-title" className="font-semibold">Account access</h3><p className="text-sm text-muted-foreground">A learner record can be managed without a platform login.</p></div>
              {learner.account ? <div className="grid justify-items-start gap-2"><Badge variant={learner.account.status === "ACTIVE" ? "success-light" : learner.account.status === "SUSPENDED" ? "destructive-light" : "warning-light"}>Account {learner.account.status.toLowerCase()}</Badge>{details?.account ? <p className="text-sm text-muted-foreground">Created {new Date(details.account.createdAt).toLocaleDateString()}</p> : null}</div> : canManage && learner.email ? <Button type="button" variant="outline" onClick={() => void runAction(`/api/admin/learners/${learner.id}/link-account`, "POST")} disabled={busy}><Link2 aria-hidden="true" /> Link matching account</Button> : <p className="text-sm text-muted-foreground">No account is linked{learner.email ? ". No matching login account was found." : "; add an email before linking one."}</p>}
            </section>
          </div>
          {details ? <div className="grid gap-6 border-t pt-4">
            <section className="grid gap-3" aria-labelledby="learner-profile-title">
              <h3 id="learner-profile-title" className="font-semibold">Trainee details</h3>
              <dl className="grid min-w-0 gap-x-6 gap-y-3 sm:grid-cols-2">
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">School / organization</dt><dd>{details.schoolName ?? "Not provided"}</dd></div>
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">Student ID / reference</dt><dd>{details.externalRef ?? "Not provided"}</dd></div>
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">Phone</dt><dd>{details.phone ?? "Not provided"}</dd></div>
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">Record status / source</dt><dd>{details.status} · {details.source}</dd></div>
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">Record created</dt><dd>{new Date(details.createdAt).toLocaleDateString()}</dd></div>
                <div className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">Added by</dt><dd>{details.createdBy ? `${details.createdBy.firstName} ${details.createdBy.lastName}` : "System"}</dd></div>
              </dl>
              {details.notes ? <p className="whitespace-pre-wrap text-sm text-muted-foreground">{details.notes}</p> : null}
            </section>
            <section className="grid gap-3 border-t pt-4" aria-labelledby="learner-enrollment-history-title">
              <h3 id="learner-enrollment-history-title" className="font-semibold">All course placements</h3>
              {details.enrollments.length ? <ul className="grid gap-3">{details.enrollments.map((item) => <li key={item.id} className="grid gap-1 border-b pb-3 last:border-b-0 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{item.course.title}</span><Badge variant={item.status === "COMPLETED" || item.status === "APPROVED" || item.status === "ACTIVE" ? "success-light" : item.status === "REJECTED" || item.status === "WITHDRAWN" ? "destructive-light" : "warning-light"}>{item.status.replaceAll("_", " ")}</Badge></div><p className="text-sm text-muted-foreground">{item.course.programCourses[0]?.program.title ?? "Program not assigned"} · {item.cohort?.name ?? "No cohort"} · Started {new Date(item.appliedAt).toLocaleDateString()}{item.completedAt ? ` · Completed ${new Date(item.completedAt).toLocaleDateString()}` : ""}</p>{item.notes ? <p className="text-sm text-muted-foreground">{item.notes}</p> : null}</li>)}</ul> : <p className="text-sm text-muted-foreground">No course placements recorded.</p>}
            </section>
            <section className="grid gap-3 border-t pt-4" aria-labelledby="learner-application-history-title">
              <h3 id="learner-application-history-title" className="font-semibold">Application history</h3>
              {details.applications.length ? <ul className="grid gap-3">{details.applications.map((item) => <li key={item.id} className="grid gap-1 border-b pb-3 last:border-b-0 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{item.course?.title ?? item.type.replaceAll("_", " ")}</span><Badge variant={item.status === "ACCEPTED" ? "success-light" : item.status === "REJECTED" || item.status === "WITHDRAWN" ? "destructive-light" : item.status === "SHORTLISTED" ? "primary-light" : "warning-light"}>{item.status.replaceAll("_", " ")}</Badge></div><p className="text-sm text-muted-foreground">Payment: {item.paymentStatus.replaceAll("_", " ")} · {item.feeAmount == null ? "Fee not recorded" : `${item.feeAmount.toLocaleString()} ${item.feeCurrency}`}{item.submittedAt ? ` · Submitted ${new Date(item.submittedAt).toLocaleDateString()}` : ""}</p>{item.cohort ? <p className="text-sm text-muted-foreground">Cohort: {item.cohort.name}</p> : null}{item.reviewNotes ? <p className="text-sm text-muted-foreground">Review note: {item.reviewNotes}</p> : null}</li>)}</ul> : <p className="text-sm text-muted-foreground">No applications linked.</p>}
            </section>
            {canViewAttendance ? <section className="grid gap-3 border-t pt-4" aria-labelledby="learner-attendance-title"><h3 id="learner-attendance-title" className="font-semibold">Attendance</h3>{details.attendanceRecords.length ? <ul className="grid gap-2">{details.attendanceRecords.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2"><span>{item.lesson?.title ?? item.cohort.name}</span><span className="text-sm text-muted-foreground">{new Date(item.sessionDate).toLocaleDateString()}</span><Badge variant={item.status === "PRESENT" || item.status === "LATE" ? "success-light" : item.status === "ABSENT" ? "destructive-light" : "warning-light"}>{item.status}</Badge></li>)}</ul> : <p className="text-sm text-muted-foreground">No attendance records.</p>}</section> : null}
            {canViewGrades ? <section className="grid gap-3 border-t pt-4" aria-labelledby="learner-grades-title"><h3 id="learner-grades-title" className="font-semibold">Assessments</h3>{details.grades.length ? <ul className="grid gap-2">{details.grades.map((item) => <li key={item.id} className="grid gap-1 border-b pb-2 last:border-b-0"><div className="flex flex-wrap items-center justify-between gap-2"><span>{item.lesson.course.title} · {item.lesson.title}</span><span className="font-medium tabular-nums">{item.score}%</span></div>{item.feedback ? <p className="text-sm text-muted-foreground">{item.feedback}</p> : null}</li>)}</ul> : <p className="text-sm text-muted-foreground">No assessment results.</p>}</section> : null}
            {canViewCertificates ? <section className="grid gap-3 border-t pt-4" aria-labelledby="learner-certificates-title"><h3 id="learner-certificates-title" className="font-semibold">Certificates</h3>{details.certificates.length ? <ul className="grid gap-2">{details.certificates.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2"><span>{item.course.title} · {item.certificateNo}</span><Badge variant={item.status === "ISSUED" ? "success-light" : "destructive-light"}>{item.status}</Badge></li>)}</ul> : <p className="text-sm text-muted-foreground">No certificates issued.</p>}</section> : null}
          </div> : null}
          {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
          </div>
          </div>
          <SheetFooter className="flex-row justify-end border-t"><Button type="button" variant="outline" onClick={() => requestClose()} disabled={busy}>Close</Button></SheetFooter>
        </SheetContent>
      ) : null}
    </Sheet>
  );
}

export function LearnerManagement({ learners, options, canManage, canManageCohorts, canReviewPayments, canViewAttendance, canViewGrades, canViewCertificates, summary }: { learners: Learner[]; options: Options; canManage: boolean; canManageCohorts: boolean; canReviewPayments: boolean; canViewAttendance: boolean; canViewGrades: boolean; canViewCertificates: boolean; summary: { total: number; active: number; withAccounts: number; awaitingPayment: number } }) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [selectedLearner, setSelectedLearner] = React.useState<Learner | null>(null);
  const [query, setQuery] = React.useState("");
  const columns = React.useMemo<ReusableDataTableColumn<Learner>[]>(() => [
    { id: "learner", header: "Learner", cell: (learner) => <div className="grid min-w-0 gap-1"><span className="truncate font-medium">{learner.firstName} {learner.lastName}</span><span className="truncate text-sm text-muted-foreground">{learner.email || learner.externalRef || "No email / ID"}</span></div> },
    { id: "program", header: "Program / course", cell: (learner) => learner.enrollments.length ? <div className="grid gap-1"><span className="font-medium">{learner.enrollments[0].course.programCourses[0]?.program.title ?? "Program not assigned"}</span><span className="text-sm text-muted-foreground">{learner.enrollments[0].course.title}</span></div> : <span className="text-muted-foreground">No course</span> },
    { id: "cohort", header: "Cohort", cell: (learner) => learner.enrollments[0]?.cohort?.name ?? <span className="text-muted-foreground">—</span> },
    { id: "payment", header: "Payment", cell: (learner) => learner.applications[0] ? <div className="grid gap-1"><Badge variant={learner.applications[0].paymentStatus === "VERIFIED" || learner.applications[0].paymentStatus === "NOT_REQUIRED" ? "success-light" : learner.applications[0].paymentStatus === "REJECTED" ? "destructive-light" : "warning-light"}>{learner.applications[0].paymentStatus.replaceAll("_", " ")}</Badge><span className="text-sm text-muted-foreground">{learner.applications[0].feeAmount == null ? "No fee recorded" : `${learner.applications[0].feeAmount.toLocaleString()} ${learner.applications[0].feeCurrency}`}</span></div> : <span className="text-muted-foreground">School / direct entry</span> },
    { id: "account", header: "Account", cell: (learner) => learner.account ? <Badge variant="success-light">Linked</Badge> : <Badge variant="outline">No account</Badge> },
    { id: "actions", header: "Actions", headerClassName: "w-36", cell: (learner) => <Button type="button" size="sm" variant="outline" aria-label={`View ${learner.firstName} ${learner.lastName}`} onClick={() => setSelectedLearner(learner)}><Eye aria-hidden="true" /> View details</Button> },
  ], []);
  const refresh = () => router.refresh();
  const normalizedQuery = query.trim().toLowerCase();
  const filteredLearners = React.useMemo(() => {
    const matches = normalizedQuery
      ? learners.filter((learner) => [
          learner.firstName,
          learner.lastName,
          learner.email,
          learner.externalRef,
          learner.schoolName,
          ...learner.enrollments.flatMap((enrollment) => [
            enrollment.course.title,
            ...enrollment.course.programCourses.map((link) => link.program.title),
          ]),
        ].some((value) => value?.toLowerCase().includes(normalizedQuery)))
      : [...learners];
    return matches.sort((left, right) =>
      `${left.lastName} ${left.firstName}`.localeCompare(`${right.lastName} ${right.firstName}`),
    );
  }, [learners, normalizedQuery]);
  const empty = normalizedQuery ? (
    <div className="grid justify-items-center gap-3 py-12 text-center">
      <div className="grid gap-1"><p className="font-semibold">No matching learners</p><p className="text-sm text-muted-foreground">Try another name, email, school, course, or student ID.</p></div>
      <Button type="button" variant="outline" onClick={() => setQuery("")}>Clear search</Button>
    </div>
  ) : (
    <div className="grid justify-items-center gap-3 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"><GraduationCap className="size-5" aria-hidden="true" /></span>
      <div className="grid gap-1"><p className="font-semibold">No learner records yet</p><p className="text-sm text-muted-foreground">Add a learner or import a school roster to get started.</p></div>
      {canManage ? <Button type="button" onClick={() => setCreateOpen(true)}><UserPlus className="size-4" aria-hidden="true" /> Add learner</Button> : null}
    </div>
  );
  return (
    <div className="grid min-w-0 gap-6">
      <PageHeader
        title="Learners & trainees"
        description="Manage learner records, course placements, cohorts, and application context separately from login access."
        actions={(
          <div className="flex flex-wrap items-center justify-end gap-2">
            <CsvExportButton href="/api/admin/learners/export" filename="santech-learners.csv" />
            {canManage ? <><LearnerImportDialog options={options} onImported={refresh} /><Button type="button" onClick={() => setCreateOpen(true)}><UserPlus className="size-4" aria-hidden="true" /> Add learner</Button></> : null}
          </div>
        )}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Learner records" value={summary.total} icon={GraduationCap} description="Account and accountless trainees" />
        <StatCard label="Active learners" value={summary.active} icon={UserCheck} description="Available for training operations" />
        <StatCard label="Login accounts" value={summary.withAccounts} icon={UsersRound} description="Learners with platform access" />
        <StatCard label="Awaiting payment" value={summary.awaitingPayment} icon={CreditCard} description="Applications requiring follow-up" />
      </div>
      <section className="grid min-w-0 gap-4" aria-labelledby="learner-roster-title">
        <div className="flex min-w-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="grid min-w-0 gap-1"><h2 id="learner-roster-title" className="font-semibold">Learner roster</h2><p className="text-sm text-muted-foreground">Training records, school placements, account links, and payment context.</p></div>
          <div className="relative min-w-0 sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" aria-label="Search learners" placeholder="Search learners" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" />
          </div>
        </div>
        <div role="region" tabIndex={0} aria-label="Learner roster table" className="w-full min-w-0 overflow-x-auto">
          <ReusableDataTable data={filteredLearners} columns={columns} getRowId={(learner) => learner.id} emptyState={empty} ariaLabel="Learner roster" resetKey={normalizedQuery} pageSizeOptions={[10, 20, 50]} initialPageSize={10} />
        </div>
        {learners.length >= 500 ? <p className="text-sm text-muted-foreground">Showing the latest 500 records. Narrow by search to find a learner.</p> : null}
      </section>
      {canManage ? <CreateLearnerDialog options={options} onCreated={refresh} open={createOpen} onOpenChange={setCreateOpen} /> : null}
      <LearnerActionsDialog learner={selectedLearner} options={options} canManage={canManage} canManageCohorts={canManageCohorts} canReviewPayments={canReviewPayments} canViewAttendance={canViewAttendance} canViewGrades={canViewGrades} canViewCertificates={canViewCertificates} onClose={() => setSelectedLearner(null)} onChanged={refresh} />
    </div>
  );
}
