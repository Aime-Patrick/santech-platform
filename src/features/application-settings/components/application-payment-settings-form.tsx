"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Frame, FramePanel } from "@/components/reui/frame";
import { useApplicationPaymentSettings, useSaveApplicationPaymentSettings } from "../hooks/use-application-payment-settings";
import type { ApplicationPaymentSettings } from "../types";

export function ApplicationPaymentSettingsForm() {
  const query = useApplicationPaymentSettings();

  if (query.isLoading) {
    return <Frame spacing="default"><FramePanel role="status" aria-label="Loading payment instructions"><div className="grid gap-4"><Skeleton className="h-20 w-full" /><Skeleton className="h-32 w-full" /><Skeleton className="h-40 w-full" /></div></FramePanel></Frame>;
  }

  if (query.isError || !query.data) {
    return <Frame spacing="default"><FramePanel role="alert" className="flex flex-col items-center gap-3 text-center"><CircleAlert className="size-6 text-destructive" aria-hidden="true" /><p className="text-sm text-foreground">{query.error?.message ?? "Payment settings could not be loaded."}</p><Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}><RotateCcw /> Retry</Button></FramePanel></Frame>;
  }

  return <PaymentSettingsEditor initialSettings={query.data.data} />;
}

function PaymentSettingsEditor({ initialSettings }: { initialSettings: ApplicationPaymentSettings }) {
  const save = useSaveApplicationPaymentSettings();
  const [draft, setDraft] = useState(initialSettings);
  const [notice, setNotice] = useState("");

  function updatePaymentMethod(index: number, patch: Partial<ApplicationPaymentSettings["paymentMethods"][number]>) {
    setDraft((current) => current ? { ...current, paymentMethods: current.paymentMethods.map((method, methodIndex) => methodIndex === index ? { ...method, ...patch } : method) } : current);
    setNotice("");
  }

  function addPaymentMethod() {
    setDraft((current) => current ? { ...current, paymentMethods: [...current.paymentMethods, { name: "", instructions: "" }] } : current);
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    try {
      const response = await save.mutateAsync(draft);
      setDraft(response.data);
      setNotice("Payment instructions saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save payment instructions. Retry.");
    }
  }

  return (
    <Frame spacing="default">
      <FramePanel>
        <form onSubmit={submit} className="grid gap-6">
          <section className="grid gap-3">
            <div className="grid gap-1">
              <h2 className="text-sm font-semibold text-foreground">Application instructions</h2>
              <p className="text-sm text-muted-foreground">Shown to applicants in the email and their secure application portal.</p>
            </div>
            <Label htmlFor="application-payment-instructions">General instructions</Label>
            <Textarea id="application-payment-instructions" value={draft.instructions} maxLength={5000} rows={4} placeholder="Explain when to pay, what reference to include, and how to submit a receipt." onChange={(event) => { setDraft({ ...draft, instructions: event.target.value }); setNotice(""); }} />
          </section>

          <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid gap-1">
                <h2 className="text-sm font-semibold text-foreground">Payment options</h2>
                <p className="text-sm text-muted-foreground">Add only verified payment details. Applicants see each option as written.</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addPaymentMethod}><Plus /> Add option</Button>
            </div>

            {draft.paymentMethods.length === 0 ? (
              <div className="flex flex-col items-start gap-3 border border-dashed border-border p-4">
                <p className="text-sm text-muted-foreground">No payment options are configured. Add a verified option before asking applicants to pay.</p>
                <Button type="button" variant="outline" size="sm" onClick={addPaymentMethod}><Plus /> Add first option</Button>
              </div>
            ) : (
              <div className="grid gap-4">
                {draft.paymentMethods.map((method, index) => (
                  <section key={index} className="grid min-w-0 gap-3 border-t border-border pt-4 sm:grid-cols-[minmax(12rem,0.7fr)_minmax(0,1.3fr)_auto] sm:items-start">
                    <div className="grid gap-2">
                      <Label htmlFor={`payment-method-name-${index}`}>Option name</Label>
                      <Input id={`payment-method-name-${index}`} value={method.name} maxLength={100} required placeholder="For example, Mobile Money" onChange={(event) => updatePaymentMethod(index, { name: event.target.value })} />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor={`payment-method-instructions-${index}`}>Payment details</Label>
                      <Textarea id={`payment-method-instructions-${index}`} value={method.instructions} maxLength={2000} required rows={3} placeholder="Recipient, account or number, currency, and any required reference." onChange={(event) => updatePaymentMethod(index, { instructions: event.target.value })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${method.name || `payment option ${index + 1}`}`} onClick={() => { setDraft({ ...draft, paymentMethods: draft.paymentMethods.filter((_, methodIndex) => methodIndex !== index) }); setNotice(""); }}><Trash2 /></Button>
                  </section>
                ))}
              </div>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p role="status" className={`text-sm ${notice && !notice.includes("saved") ? "text-destructive" : "text-muted-foreground"}`}>{notice || "Applicants can submit their proof of payment through the secure portal."}</p>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving..." : <><Save /> Save instructions</>}</Button>
          </div>
        </form>
      </FramePanel>
    </Frame>
  );
}
