"use client";

import * as React from "react";
import { Check, CircleAlert, Code2, Eye, RotateCcw, Save } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Frame, FramePanel } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_EMAIL_TEMPLATES } from "@/lib/email/email-template-defaults";
import { useEmailTemplates, useSaveEmailTemplate } from "../hooks/use-email-templates";
import type { EmailTemplateContent, EmailTemplateEvent, EmailTemplateListItem, EmailTemplateResponse } from "../types";

const sampleValues: Record<string, string> = {
  firstName: "Aime",
  roleNames: "Learner",
  roleLabel: "Assigned role",
  inviteUrl: "https://platform.santechconnect.com/accept-invitation",
  expiresInDays: "7",
  expiresInMinutes: "30",
  resetUrl: "https://platform.santechconnect.com/reset-password",
  loginUrl: "https://platform.santechconnect.com/login",
  courseTitle: "Full-Stack Software Engineering",
  enrollmentStatus: "approved",
  portalUrl: "https://platform.santechconnect.com/application-portal?token=secure-link",
  paymentInstructions: "Use one of the verified payment options below. Upload your receipt in the application portal.",
  paymentMethods: "Mobile Money\nUse the official number provided by SAN TECH.",
  status: "under review",
  nextStep: "Your application is being reviewed.",
};

function previewHtml(template: EmailTemplateContent, logoUrl: string) {
  const values: Record<string, string> = { ...sampleValues, logoUrl };
  return template.html.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : value.replace(/[&<>"']/g, (char: string) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
  }).replace(/<img\b[^>]*src="\s*"[^>]*>/gi, "");
}

export function EmailTemplateManager({ initialData }: { initialData?: EmailTemplateResponse }) {
  const query = useEmailTemplates(initialData);
  const save = useSaveEmailTemplate();
  const [selectedEvent, setSelectedEvent] = React.useState<EmailTemplateEvent>(initialData?.data[0]?.event ?? "INVITATION");
  const [drafts, setDrafts] = React.useState<Partial<Record<EmailTemplateEvent, EmailTemplateContent>>>({});
  const [notice, setNotice] = React.useState<string | null>(null);
  const templates = query.data?.data ?? [];
  const selected = templates.find((template) => template.event === selectedEvent);
  const draft = drafts[selectedEvent] ?? selected;
  const selectedIds = React.useMemo(() => new Set<string | number>([selectedEvent]), [selectedEvent]);

  const columns = React.useMemo<DataTableColumn<EmailTemplateListItem>[]>(() => [
    {
      id: "template",
      header: "Template",
      cell: (template) => (
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-medium text-foreground">{template.name}</span>
          <span className="text-xs text-muted-foreground">{template.trigger}</span>
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (template) => <Badge variant={template.isEnabled ? "success-light" : "warning-light"}>{template.isEnabled ? "Enabled" : "Disabled"}</Badge>,
      className: "w-24",
    },
  ], []);

  const updateDraft = (patch: Partial<EmailTemplateContent>) => {
    if (!draft) return;
    setNotice(null);
    setDrafts((current) => ({ ...current, [selectedEvent]: { ...draft, ...patch } }));
  };

  const restoreDefault = () => {
    const defaults = DEFAULT_EMAIL_TEMPLATES[selectedEvent];
    setDrafts((current) => ({
      ...current,
      [selectedEvent]: { event: selectedEvent, ...defaults, isEnabled: true },
    }));
    setNotice("Built-in template restored in the editor. Save to apply it.");
  };

  const saveDraft = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    setNotice(null);
    try {
      const result = await save.mutateAsync(draft);
      setDrafts((current) => ({ ...current, [selectedEvent]: result.data }));
      setNotice("Template saved. Future emails using this action will use the updated content.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save template. Try again.");
    }
  };

  if (query.isLoading) {
    return (
      <Frame spacing="default" className="grid min-w-0 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.5fr)]">
        <FramePanel role="status" aria-label="Loading email templates"><Skeleton className="h-72" /></FramePanel>
        <FramePanel><Skeleton className="h-[42rem]" /></FramePanel>
      </Frame>
    );
  }

  if (query.isError) {
    return (
      <Frame spacing="default">
        <FramePanel role="alert" className="flex flex-col items-center gap-3 text-center">
          <CircleAlert className="size-6 text-destructive" aria-hidden="true" />
          <p className="text-sm text-foreground">{query.error.message}</p>
          <Button type="button" variant="outline" onClick={() => void query.refetch()}><RotateCcw /> Retry</Button>
        </FramePanel>
      </Frame>
    );
  }

  return (
    <Frame spacing="default" className="grid min-w-0 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.5fr)]">
      <FramePanel className="min-w-0">
        <section aria-label="Email actions" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">Triggered emails</h2>
          <Badge variant="outline">{templates.length}</Badge>
        </div>
        <DataTable
          data={templates}
          columns={columns}
          getRowId={(template) => template.event}
          selectedIds={selectedIds}
          onRowClick={(template) => setSelectedEvent(template.event)}
          showRowChevron={false}
          variant="flush"
          emptyMessage={<div className="flex flex-col items-center gap-2"><CircleAlert className="size-5 text-muted-foreground" /><span>No email actions are configured.</span><Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Reload actions</Button></div>}
        />
        </section>
      </FramePanel>

      {draft ? (
        <FramePanel className="min-w-0">
          <form onSubmit={saveDraft}>
            <div className="grid min-w-0 gap-6 2xl:grid-cols-2">
            <section className="flex min-w-0 flex-col gap-4" aria-label="Template editor">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-foreground">{selected?.label ?? draft.name}</h2>
                  <p className="text-xs text-muted-foreground">{selected?.trigger}</p>
                </div>
                <Badge variant="secondary"><Code2 /> HTML email</Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium text-foreground">
                  Template name
                  <Input value={draft.name} maxLength={120} onChange={(event) => updateDraft({ name: event.target.value })} />
                </label>
                <label className="grid gap-2 text-sm font-medium text-foreground">
                  Subject
                  <Input value={draft.subject} maxLength={500} onChange={(event) => updateDraft({ subject: event.target.value })} />
                </label>
              </div>

              <label className="grid gap-2 text-sm font-medium text-foreground">
                HTML
                <Textarea
                  value={draft.html}
                  onChange={(event) => updateDraft({ html: event.target.value })}
                  rows={18}
                  className="resize-y bg-background font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50"
                  spellCheck={false}
                  aria-label="Email HTML"
                />
              </label>

              <label className="grid gap-2 text-sm font-medium text-foreground">
                Plain-text fallback
                <Textarea
                  value={draft.text}
                  onChange={(event) => updateDraft({ text: event.target.value })}
                  rows={5}
                  className="resize-y bg-background text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50"
                  aria-label="Plain text email"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="email-template-enabled">Delivery</Label>
                  <label className="flex items-center gap-2 text-sm text-foreground">
                    <input
                      id="email-template-enabled"
                      type="checkbox"
                      checked={draft.isEnabled}
                      onChange={(event) => updateDraft({ isEnabled: event.target.checked })}
                      className="size-4 accent-primary"
                    />
                    Send when this action occurs
                  </label>
                </div>
                <Button type="button" variant="outline" onClick={restoreDefault}>Restore default</Button>
              </div>

              <div className="grid gap-2 bg-muted/50 p-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Available placeholders</span>
                <code className="break-words leading-5">{`{{firstName}} {{logoUrl}} {{inviteUrl}} {{resetUrl}} {{loginUrl}} {{portalUrl}} {{paymentInstructions}} {{paymentMethods}} {{status}} {{nextStep}} {{roleNames}} {{roleLabel}} {{courseTitle}} {{enrollmentStatus}} {{expiresInDays}} {{expiresInMinutes}}`}</code>
                <span>The logo uses the published Cloudinary logo from Site Settings.</span>
              </div>

              {notice ? <p role="status" className="text-sm text-muted-foreground">{notice}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">The selected action is fixed; its content can be customized.</p>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? <><Save /> Saving...</> : <><Check /> Save template</>}
                </Button>
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-3" aria-label="Email preview">
              <div className="flex items-center gap-2">
                <Eye className="size-4 text-muted-foreground" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-foreground">Preview</h2>
              </div>
              <div className="grid gap-2 border-b border-border pb-3">
                <span className="text-xs text-muted-foreground">Subject</span>
                <p className="break-words text-sm font-medium text-foreground">{draft.subject.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => sampleValues[key] ?? "")}</p>
              </div>
              <iframe
                title={`${selected?.label ?? draft.name} email preview`}
                sandbox=""
                referrerPolicy="no-referrer"
                srcDoc={previewHtml(draft, query.data?.logoUrl ?? "")}
                className="h-[38rem] w-full rounded-lg border border-border bg-white"
              />
              <p className="text-xs text-muted-foreground">Preview uses sample recipient details. The email is rendered in an isolated frame.</p>
            </section>
            </div>
          </form>
        </FramePanel>
      ) : (
        <FramePanel className="flex flex-col items-center justify-center gap-3 text-center">
          <CircleAlert className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Select an email action to edit its template.</p>
        </FramePanel>
      )}
    </Frame>
  );
}
