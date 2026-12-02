"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, ClipboardCheck, Copy, Eye, Link2, Mail, MoreHorizontal, X } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { ApplicationFileViewer } from "@/components/applications/application-file-viewer";
import {
  useResendApplicationPortalLink,
  useRefreshApplicationPortalLink,
  useUpdateApplicationStatus,
  useReviewApplicationPayment,
  useSetApplicationFee,
  type ApplicationDecisionStatus,
} from "@/features/applications";
import type { listApplicationsForReview } from "@/lib/services/application-service";

type ApplicationRow = Awaited<
  ReturnType<typeof listApplicationsForReview>
>[number];

type ApplicationDetail = {
  label: string;
  value: string;
};

function formatStatus(value: string) {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function applicationDetails(item: ApplicationRow): ApplicationDetail[] {
  try {
    const payload = JSON.parse(item.coverLetter ?? "") as Record<
      string,
      unknown
    >;
    return Object.entries(payload)
      .filter(([key]) => !["name", "email"].includes(key))
      .map(([key, value]) => ({
        label: key
          .replace(/[A-Z]/g, (letter) => ` ${letter}`)
          .replace(/^./, (letter) => letter.toUpperCase()),
        value: String(value ?? "Not provided"),
      }));
  } catch {
    return [{ label: "Statement", value: item.coverLetter ?? "Not provided" }];
  }
}

const decisionOptions = [
  {
    value: "UNDER_REVIEW",
    label: "Under review",
    hint: "Assessment in progress",
    active: "has-checked:border-warning/70 has-checked:bg-warning/10 has-checked:text-warning-foreground has-checked:ring-1 has-checked:ring-warning/30",
  },
  {
    value: "SHORTLISTED",
    label: "Shortlisted",
    hint: "Moved to the next stage",
    active: "has-checked:border-info/70 has-checked:bg-info/10 has-checked:text-info-foreground has-checked:ring-1 has-checked:ring-info/30",
  },
  {
    value: "ACCEPTED",
    label: "Accepted",
    hint: "Approved for the program",
    active: "has-checked:border-success/70 has-checked:bg-success/10 has-checked:text-success-foreground has-checked:ring-1 has-checked:ring-success/30",
  },
  {
    value: "REJECTED",
    label: "Rejected",
    hint: "Not moving forward",
    active: "has-checked:border-destructive/70 has-checked:bg-destructive/10 has-checked:text-destructive has-checked:ring-1 has-checked:ring-destructive/30",
  },
  {
    value: "WITHDRAWN",
    label: "Withdrawn",
    hint: "Closed without a decision",
    active: "has-checked:border-muted-foreground/50 has-checked:bg-muted has-checked:text-foreground has-checked:ring-1 has-checked:ring-muted-foreground/20",
  },
] as const;

function statusVariant(status: string) {
  if (status === "ACCEPTED") return "success-light" as const;
  if (status === "REJECTED") return "destructive-light" as const;
  if (status === "UNDER_REVIEW" || status === "SUBMITTED") return "warning-light" as const;
  if (status === "SHORTLISTED") return "info-light" as const;
  return "outline" as const;
}

function paymentStatusVariant(status: string) {
  if (status === "VERIFIED" || status === "NOT_REQUIRED") return "success-light" as const;
  if (status === "REJECTED") return "destructive-light" as const;
  if (status === "PROOF_SUBMITTED") return "info-light" as const;
  return "warning-light" as const;
}

export function ApplicationReviewTable({
  applications,
  initialApplicationId,
}: {
  applications: ApplicationRow[];
  initialApplicationId?: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<ApplicationRow | null>(() =>
    applications.find((item) => item.id === initialApplicationId) ?? null,
  );
  const [resendFeedback, setResendFeedback] = useState<{
    applicationId: string;
    state: "pending" | "success" | "error";
    message: string;
  } | null>(null);
  const [freshPortalLink, setFreshPortalLink] = useState<{
    email: string;
    url: string;
    expiresAt: string;
  } | null>(null);
  const [copyLinkState, setCopyLinkState] = useState<"copied" | "failed" | null>(null);
  const portalLinkInputRef = useRef<HTMLInputElement>(null);
  const updateStatusMutation = useUpdateApplicationStatus();
  const resendPortalLinkMutation = useResendApplicationPortalLink();
  const refreshPortalLinkMutation = useRefreshApplicationPortalLink();
  const paymentReviewMutation = useReviewApplicationPayment();
  const setFeeMutation = useSetApplicationFee();
  const [paymentNote, setPaymentNote] = useState("");

  function openApplication(item: ApplicationRow) {
    setPaymentNote(item.paymentReviewNote ?? "");
    paymentReviewMutation.reset();
    setFeeMutation.reset();
    setSelected(item);
  }

  function reviewPayment(status: "VERIFIED" | "REJECTED") {
    if (!selected || paymentReviewMutation.isPending) return;
    paymentReviewMutation.mutate({ applicationId: selected.id, status, note: paymentNote.trim() || undefined }, {
      onSuccess: () => { setSelected(null); router.refresh(); },
    });
  }

  function setCurrentProgramFee() {
    if (!selected || setFeeMutation.isPending) return;
    setFeeMutation.mutate(selected.id, { onSuccess: () => { setSelected(null); router.refresh(); } });
  }

  function handleResendPortalLink(item: ApplicationRow) {
    if (resendPortalLinkMutation.isPending) return;

    setFreshPortalLink(null);
    setCopyLinkState(null);
    setResendFeedback({
      applicationId: item.id,
      state: "pending",
      message: `Sending a fresh link to ${item.applicant.email}...`,
    });
    resendPortalLinkMutation.mutate(item.id, {
      onSuccess: () => {
        setResendFeedback({
          applicationId: item.id,
          state: "success",
          message: `A fresh link was emailed to ${item.applicant.email}. The previous link is no longer valid.`,
        });
        router.refresh();
      },
      onError: (error) => {
        setResendFeedback({
          applicationId: item.id,
          state: "error",
          message: error.message,
        });
      },
    });
  }

  function handleGeneratePortalLink(item: ApplicationRow) {
    if (refreshPortalLinkMutation.isPending) return;

    setResendFeedback(null);
    setFreshPortalLink(null);
    setCopyLinkState(null);
    refreshPortalLinkMutation.reset();
    refreshPortalLinkMutation.mutate(item.id, {
      onSuccess: ({ data }) => {
        const url = new URL("/application-portal", window.location.origin);
        url.searchParams.set("token", data.token);
        setFreshPortalLink({
          email: item.applicant.email,
          url: url.toString(),
          expiresAt: data.expiresAt,
        });
        router.refresh();
      },
    });
  }

  async function handleCopyFreshPortalLink() {
    if (!freshPortalLink) return;

    let copied = false;
    try {
      await navigator.clipboard.writeText(freshPortalLink.url);
      copied = true;
    } catch {
      const previousFocus = document.activeElement as HTMLElement | null;
      const field = Object.assign(document.createElement("textarea"), {
        value: freshPortalLink.url,
      });
      field.setAttribute("readonly", "");
      field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
      document.body.append(field);
      field.select();
      try {
        copied = document.execCommand("copy");
      } finally {
        field.remove();
        previousFocus?.focus({ preventScroll: true });
      }
    }

    setCopyLinkState(copied ? "copied" : "failed");
    if (!copied) portalLinkInputRef.current?.select();
  }

  function handleDecisionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || updateStatusMutation.isPending) return;

    const formData = new FormData(event.currentTarget);
    updateStatusMutation.mutate(
      {
        applicationId: selected.id,
        status: String(formData.get("status")) as ApplicationDecisionStatus,
        reviewNotes:
          String(formData.get("reviewNotes") ?? "").trim() || undefined,
      },
      {
        onSuccess: () => {
          setSelected(null);
          router.refresh();
        },
      },
    );
  }

  const columns: DataTableColumn<ApplicationRow>[] = [
    {
      id: "number",
      header: "#",
      className: "w-14 text-muted-foreground",
      headerClassName: "w-14",
      cell: (_item, index) => <span className="tabular-nums">{index + 1}</span>,
    },
    {
      id: "applicant",
      header: "Applicant",
      accessorKey: "applicant",
      sortable: true,
      cell: (item) => (
        <div className="min-w-44">
          <p className="font-semibold leading-5">
            {item.applicant.firstName} {item.applicant.lastName}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {item.applicant.email}
          </p>
        </div>
      ),
    },
    {
      id: "type",
      header: "Type",
      accessorKey: "type",
      sortable: true,
      cell: (item) => formatStatus(item.type),
    },
    {
      id: "course",
      header: "Course",
      cell: (item) => (
        <div className="min-w-0 max-w-56">
          <span className="block truncate">{item.course?.title ?? "General application"}</span>
          {item.course?.programCourses.length ? <span className="block truncate text-xs text-muted-foreground">{item.course.programCourses.map(({ program }) => program.title).join(", ")}</span> : null}
        </div>
      ),
    },
    {
      id: "payment",
      header: "Payment",
      cell: (item) => (
        <div className="grid justify-items-start gap-1">
          <span className="whitespace-nowrap font-medium tabular-nums">{item.feeAmount == null ? "Fee not recorded" : item.feeAmount > 0 ? `${new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(item.feeAmount)} ${item.feeCurrency}` : "No fee"}</span>
          <Badge variant={paymentStatusVariant(item.paymentStatus)}>{formatStatus(item.paymentStatus)}</Badge>
        </div>
      ),
    },
    {
      id: "submitted",
      header: "Submitted",
      accessorKey: "submittedAt",
      sortable: true,
      cell: (item) => (
        <span className="whitespace-nowrap text-muted-foreground">
          {item.submittedAt?.toLocaleDateString("en", {
            year: "numeric",
            month: "short",
            day: "numeric",
          }) ?? "Not submitted"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (item) => (
        <Badge variant={statusVariant(item.status)}>{formatStatus(item.status)}</Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      align: "right",
      className: "w-24",
      cell: (item) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                onClick={(event) => event.stopPropagation()}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Actions for ${item.applicant.firstName} ${item.applicant.lastName}`}
              >
                <MoreHorizontal className="size-4" />
              </button>
            }
          />
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => {
                updateStatusMutation.reset();
                resendPortalLinkMutation.reset();
                openApplication(item);
              }}
            >
              <Eye aria-hidden="true" />
              View application
            </DropdownMenuItem>
            <DropdownMenuItem
              className="whitespace-nowrap"
              onClick={() => {
                updateStatusMutation.reset();
                resendPortalLinkMutation.reset();
                openApplication(item);
              }}
            >
              <ClipboardCheck aria-hidden="true" />
              Review decision
            </DropdownMenuItem>
            {item.status !== "DRAFT" && item.status !== "WITHDRAWN" ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="whitespace-nowrap"
                  disabled={resendPortalLinkMutation.isPending}
                  onClick={() => handleResendPortalLink(item)}
                >
                  <Mail aria-hidden="true" />
                  {resendFeedback?.applicationId === item.id &&
                  resendFeedback.state === "pending"
                    ? "Sending link..."
                    : "Resend applicant link"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="whitespace-nowrap"
                  disabled={refreshPortalLinkMutation.isPending}
                  onClick={() => handleGeneratePortalLink(item)}
                >
                  <Link2 aria-hidden="true" />
                  {refreshPortalLinkMutation.isPending
                    ? "Generating link..."
                    : "Generate fresh link"}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-3">
        <DataTable
          data={applications}
          columns={columns}
          getRowId={(item) => item.id}
          onRowClick={(item) => {
            updateStatusMutation.reset();
            resendPortalLinkMutation.reset();
            openApplication(item);
          }}
          searchFilter={(item, query) =>
            `${item.applicant.firstName} ${item.applicant.lastName} ${item.applicant.email} ${item.course?.title ?? ""}`
              .toLowerCase()
              .includes(query)
          }
          searchKey="type"
          searchPlaceholder="Search applicant, email, or course..."
          pagination
          pageSize={10}
          pageSizeOptions={[10, 25, 50]}
          showPageSizeSelector
          tableClassName="min-w-[1120px]"
          variant="card"
          emptyMessage="No applications have been submitted yet."
        />
        {resendFeedback ? (
          <p
            className={`text-sm ${resendFeedback.state === "error" ? "text-destructive" : "text-muted-foreground"}`}
            role={resendFeedback.state === "error" ? "alert" : "status"}
          >
            {resendFeedback.message}
          </p>
        ) : null}
        {refreshPortalLinkMutation.error ? (
          <p className="text-sm text-destructive" role="alert">
            {refreshPortalLinkMutation.error.message}
          </p>
        ) : null}
        {freshPortalLink ? (
          <section
            className="grid gap-3 border-t border-border pt-4"
            aria-label="Fresh applicant portal link"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-foreground">Fresh applicant link ready</p>
                <p className="text-sm text-muted-foreground">
                  Share with {freshPortalLink.email}. The previous link is no longer valid.
                </p>
              </div>
              <p className="text-xs text-muted-foreground" role="status">
                Expires {new Date(freshPortalLink.expiresAt).toLocaleString()}
              </p>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <Input
                ref={portalLinkInputRef}
                readOnly
                aria-label="Fresh applicant portal URL"
                value={freshPortalLink.url}
                onFocus={(event) => event.currentTarget.select()}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={handleCopyFreshPortalLink}
              >
                <Copy aria-hidden="true" />
                {copyLinkState === "copied" ? "Copied" : "Copy link"}
              </Button>
            </div>
            {copyLinkState === "failed" ? (
              <p className="text-sm text-muted-foreground" role="status">
                Copy was blocked. The link is selected above so you can copy it manually.
              </p>
            ) : copyLinkState === "copied" ? (
              <p className="text-sm text-muted-foreground" role="status">
                Link copied.
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="sm:max-w-6xl" showCloseButton={false}>
          {selected ? (
            <div className="flex h-[min(calc(90vh-2rem),748px)] min-h-0 flex-col overflow-hidden">
            <header className="flex shrink-0 items-start justify-between gap-5 border-b border-border/70 px-5 py-4 sm:px-7 sm:py-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    {formatStatus(selected.type)} application
                  </span>
                  <Badge variant={statusVariant(selected.status)}>{formatStatus(selected.status)}</Badge>
                </div>
                <DialogTitle className="mt-2 truncate text-2xl font-bold tracking-tight text-foreground">
                  {selected.applicant.firstName} {selected.applicant.lastName}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-sm text-muted-foreground">
                  {selected.applicant.email}
                </DialogDescription>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close application review"
              >
                <X className="size-5" />
              </button>
            </header>

            <form
              onSubmit={handleDecisionSubmit}
              className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden"
            >
              <section className="min-w-0 px-5 py-5 sm:px-7 lg:overflow-y-auto lg:py-6">
                <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-4">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Application details
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Information provided by the learner.
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Submitted
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {selected.submittedAt?.toLocaleDateString("en", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      }) ?? "Not submitted"}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                  {applicationDetails(selected).map((entry) => (
                    <div
                      key={entry.label}
                      className="min-w-0 border-b border-border/60 pb-5 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0"
                    >
                      <p className="text-xs font-semibold text-muted-foreground">
                        {entry.label}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
                        {entry.value}
                      </p>
                    </div>
                  ))}
                </div>

                <section className="mt-6 grid gap-3 border-t border-border/70 pt-5" aria-label="Application attachments">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Supporting documents</h3>
                    <p className="mt-1 text-xs text-muted-foreground">Payment proof and other files submitted with this application.</p>
                  </div>
                  {selected.files.length ? (
                    <ul className="grid gap-2">
                      {selected.files.map((file) => (
                        <li key={file.id} className="flex min-w-0 items-center justify-between gap-3">
                          <span className="min-w-0 truncate text-sm text-foreground">{file.name}</span>
                          <ApplicationFileViewer file={file} />
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">No files have been uploaded yet.</p>}
                </section>
              </section>

              <aside className="flex min-h-0 flex-col border-t border-border/70 bg-muted/20 px-5 py-5 lg:overflow-y-auto lg:border-l lg:border-t-0">
                <div>
                  <div className="grid gap-2 border-b border-border/70 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">Payment verification</p>
                      <Badge variant={paymentStatusVariant(selected.paymentStatus)}>{formatStatus(selected.paymentStatus)}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{selected.feeAmount == null ? "Fee has not been recorded" : selected.feeAmount > 0 ? `Fee: ${new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(selected.feeAmount)} ${selected.feeCurrency}` : "No payment required"}</p>
                    {selected.type === "TRAINING" && selected.feeAmount == null ? (
                      <div className="grid gap-2">
                        <p className="text-xs leading-5 text-muted-foreground">This application predates fee snapshots. Set the current program fee only after confirming it matches the amount the applicant was told.</p>
                        <Button type="button" size="sm" variant="outline" disabled={setFeeMutation.isPending} onClick={setCurrentProgramFee}>{setFeeMutation.isPending ? "Setting fee…" : "Set from current program fee"}</Button>
                        {setFeeMutation.error ? <p role="alert" className="text-sm text-destructive">{setFeeMutation.error.message}</p> : null}
                      </div>
                    ) : null}
                    {selected.paymentReviewedBy ? <p className="text-xs text-muted-foreground">Reviewed by {selected.paymentReviewedBy.firstName} {selected.paymentReviewedBy.lastName}{selected.paymentReviewedAt ? ` · ${selected.paymentReviewedAt.toLocaleDateString("en", { dateStyle: "medium" })}` : ""}</p> : null}
                    {selected.feeAmount != null && selected.feeAmount > 0 && selected.paymentStatus === "PROOF_SUBMITTED" ? (
                      <>
                        <label className="grid gap-1.5 text-xs font-medium text-muted-foreground" htmlFor="payment-review-note">Review note</label>
                        <Input id="payment-review-note" value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} placeholder="Optional note for a rejected proof" maxLength={1000} />
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" size="sm" disabled={paymentReviewMutation.isPending} onClick={() => reviewPayment("VERIFIED")}><BadgeCheck aria-hidden="true" /> Verify payment</Button>
                          <Button type="button" size="sm" variant="destructive" disabled={paymentReviewMutation.isPending} onClick={() => reviewPayment("REJECTED")}>{paymentReviewMutation.isPending ? "Saving…" : "Reject proof"}</Button>
                        </div>
                      </>
                    ) : null}
                    {paymentReviewMutation.error ? <p role="alert" className="text-sm text-destructive">{paymentReviewMutation.error.message}</p> : null}
                    {selected.paymentReviewNote && selected.paymentStatus === "REJECTED" ? <p role="status" className="text-sm text-muted-foreground">Last note: {selected.paymentReviewNote}</p> : null}
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-sm font-semibold text-foreground">
                    Review decision
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Choose the next outcome. Changes are recorded in the audit
                    log.
                  </p>
                </div>

                <fieldset className="mt-4 grid gap-2">
                  <legend className="sr-only">Decision</legend>
                  {decisionOptions.map((option) => (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border border-border/70 bg-background px-3.5 py-3 transition-colors hover:border-foreground/25 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50 ${option.active}`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value={option.value}
                        defaultChecked={
                          option.value ===
                          (selected.status === "SUBMITTED"
                            ? "UNDER_REVIEW"
                            : selected.status)
                        }
                        className="size-4 shrink-0 accent-current"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold leading-tight">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                          {option.hint}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                <label className="mt-5 grid gap-2">
                  <span className="text-sm font-medium">
                    Review note{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </span>
                  <textarea
                    name="reviewNotes"
                    rows={4}
                    defaultValue={selected.reviewNotes ?? ""}
                    placeholder="Add requirements, next steps, or feedback for the applicant."
                    className="min-h-24 w-full resize-y rounded-xl border border-input bg-background px-3 py-2.5 text-sm leading-5 outline-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                  />
                </label>

                <div className="mt-auto pt-5">
                  {selected.status !== "DRAFT" && selected.status !== "WITHDRAWN" ? (
                    <div className="mb-4 grid gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={resendPortalLinkMutation.isPending}
                        onClick={() => resendPortalLinkMutation.mutate(selected.id)}
                      >
                        <Mail className="size-4" aria-hidden="true" />
                        {resendPortalLinkMutation.isPending ? "Sending link..." : "Resend applicant link"}
                      </Button>
                      {resendPortalLinkMutation.isSuccess ? (
                        <p role="status" className="text-xs text-muted-foreground">
                          A fresh link was emailed to {selected.applicant.email}. The previous link is no longer valid.
                        </p>
                      ) : null}
                      {resendPortalLinkMutation.error ? (
                        <p role="alert" className="text-xs text-destructive">
                          {resendPortalLinkMutation.error.message}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {updateStatusMutation.error ? (
                    <p
                      role="alert"
                      className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    >
                      {updateStatusMutation.error.message}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={updateStatusMutation.isPending}
                    aria-busy={updateStatusMutation.isPending}
                    className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#123568] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0a1f44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#123568]/40 disabled:cursor-wait disabled:opacity-70"
                  >
                    {updateStatusMutation.isPending ? (
                      <>
                        <span
                          aria-hidden
                          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                        />
                        <span>Saving decision...</span>
                      </>
                    ) : (
                      <span>Save decision</span>
                    )}
                  </button>
                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    Visible to authorized reviewers only.
                  </p>
                </div>
              </aside>
            </form>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
