"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, CircleAlert, Eye, EyeOff, FileText, RotateCcw, Upload, UserPlus } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApplicationFileViewer } from "@/components/applications/application-file-viewer";
import { PortalResponseError, useApplicationPortal, useCreateLearnerAccount, useUploadApplicationProof } from "../hooks/use-application-portal";
import type { ApplicationPortalData } from "../types";

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusVariant(status: string) {
  if (status === "ACCEPTED") return "success-light" as const;
  if (status === "REJECTED") return "destructive-light" as const;
  if (status === "SUBMITTED") return "warning-light" as const;
  return "info-light" as const;
}

function readableBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function paymentStatusVariant(status: ApplicationPortalData["paymentStatus"]) {
  if (status === "VERIFIED" || status === "NOT_REQUIRED") return "success-light" as const;
  if (status === "REJECTED") return "destructive-light" as const;
  if (status === "PROOF_SUBMITTED") return "info-light" as const;
  return "warning-light" as const;
}

export function ApplicationPortal({ token }: { token: string }) {
  const query = useApplicationPortal(token);
  const upload = useUploadApplicationProof(token);
  const account = useCreateLearnerAccount(token);
  const [proof, setProof] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [accountError, setAccountError] = useState("");

  if (query.isLoading) {
    return <Card size="default" className="w-full max-w-3xl"><CardHeader><Skeleton className="h-6 w-48" /><Skeleton className="h-5 w-72" /></CardHeader><CardContent className="grid gap-4" role="status" aria-label="Loading application status"><Skeleton className="h-20 w-full" /><Skeleton className="h-32 w-full" /><Skeleton className="h-28 w-full" /></CardContent></Card>;
  }

  if (query.isError || !query.data?.data) {
    const responseError = query.error instanceof PortalResponseError ? query.error : null;
    const tokenLooksInvalid = token.length < 32;
    const linkIsInactive = tokenLooksInvalid || responseError?.status === 400 || responseError?.status === 404;
    const title = tokenLooksInvalid
      ? "This application link is incomplete"
      : responseError?.status === 404
      ? "This application link is no longer active"
      : responseError?.status === 400
        ? "This application link is invalid"
        : "We couldn’t load your application";
    const description = tokenLooksInvalid
      ? "The link appears to be missing part of its secure address."
      : responseError?.status === 404
      ? "The link may have expired or been replaced when admissions issued a newer one."
      : responseError?.status === 400
        ? "The link is incomplete or invalid. Check the address or ask admissions for a new link."
        : "Check your connection, then try loading the application again.";

    return (
      <Card size="default" className="w-full max-w-xl">
        <CardHeader className="flex-row items-start gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <CircleAlert aria-hidden="true" className="size-5" />
          </div>
          <div className="grid min-w-0 gap-1">
            <CardTitle className="text-balance">{title}</CardTitle>
            <CardDescription className="text-pretty leading-6">{description}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1 border-t border-border pt-4">
            <p className="text-sm font-medium text-foreground">Next step</p>
            <p className="text-sm leading-6 text-muted-foreground">
              {linkIsInactive
                ? "Contact the admissions team and ask them to generate a fresh application link."
                : "If this continues, contact the admissions team for help."}
            </p>
          </div>
          {!linkIsInactive ? (
            <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
              <RotateCcw aria-hidden="true" />
              {query.isFetching ? "Checking…" : "Try again"}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  const application = query.data.data;

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proof) return;
    const form = event.currentTarget;
    try {
      await upload.mutateAsync(proof);
      setProof(null);
      form.reset();
    } catch {
      // The mutation error is rendered next to the upload control.
    }
  }

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAccountError("");
    if (password !== confirmPassword) {
      setAccountError("The passwords do not match.");
      return;
    }
    try {
      await account.mutateAsync(password);
      setAccountCreated(true);
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Account setup failed. Please retry.");
    }
  }

  return (
    <Card size="default" className="w-full max-w-3xl">
      <CardHeader className="gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Training application</p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <CardTitle className="tracking-tight">Application status</CardTitle>
            <CardDescription className="text-pretty leading-6">
              {application.courseTitle}
              <span aria-hidden className="mx-2 inline-block size-1 shrink-0 rounded-full bg-muted-foreground/40 align-middle" />
              Submitted {new Date(application.submittedAt).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}
            </CardDescription>
          </div>
          <Badge variant={statusVariant(application.status)}>{statusLabel(application.status)}</Badge>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{application.applicantName}</span>
          <span aria-hidden className="inline-block size-1 shrink-0 rounded-full bg-muted-foreground/40" />
          <span className="break-all">{application.email}</span>
        </p>
      </CardHeader>

      <CardContent className="grid gap-6">
        <section aria-label="Application fee status" className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <div className="grid gap-1">
            <p className="text-sm font-semibold text-foreground">Application fee</p>
            <p className="text-sm text-muted-foreground">{application.feeAmount == null ? "Admissions is confirming the fee" : application.feeAmount > 0 ? `${new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(application.feeAmount)} ${application.feeCurrency}` : "No payment required"}</p>
          </div>
          <Badge variant={paymentStatusVariant(application.paymentStatus)}>{statusLabel(application.paymentStatus)}</Badge>
        </section>
        {application.paymentReviewNote ? <p role="status" className="text-sm text-muted-foreground">Payment review: {application.paymentReviewNote}</p> : null}
        {application.paymentStatus === "UNCONFIRMED" ? <p role="status" className="text-sm text-muted-foreground">Your application is being matched to its program fee. Admissions will update your secure portal before requesting payment.</p> : null}
        {application.canUploadProof ? (
          <section aria-labelledby="payment-options-title" className="grid gap-4 border-t border-border pt-5">
            <div className="grid gap-1">
              <h2 id="payment-options-title" className="text-base font-semibold text-foreground">Payment options</h2>
              <p className="text-sm leading-6 text-muted-foreground text-pretty">
                {application.payment.instructions || "Use a verified option below. If none are listed, confirm details with admissions before paying."}
              </p>
            </div>
            {application.payment.paymentMethods.length ? (
              <ul className="grid gap-4">
                {application.payment.paymentMethods.map((method, index) => (
                  <li key={`${method.name}-${index}`} className="grid min-w-0 content-start gap-2 border-t border-border pt-3">
                    <h3 className="text-sm font-semibold text-foreground">{method.name}</h3>
                    <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                      {method.instructions.split(/\r?\n/).filter((line) => line.trim()).map((line, lineIndex) => {
                        const detail = line.match(/^([^:]{2,28}):\s*(.*)$/);
                        return (
                          <div key={`${lineIndex}-${line}`} className={`grid min-w-0 gap-0.5 ${detail ? "" : "sm:col-span-2"}`}>
                            <dt className="text-xs text-muted-foreground">{detail?.[1] ?? "Payment details"}</dt>
                            <dd className="break-words text-sm font-medium leading-5 text-foreground">{detail?.[2] ?? line}</dd>
                          </div>
                        );
                      })}
                    </dl>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <p className="text-sm text-muted-foreground">No payment option is listed yet. Please confirm details with admissions before paying.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Refresh options</Button>
              </div>
            )}

            <form aria-labelledby="payment-proof-title" onSubmit={submitProof} className="grid gap-3 border-t border-border pt-4">
              <div className="grid gap-1">
                <Label htmlFor="payment-proof" id="payment-proof-title">
                  Proof of payment <span className="text-destructive" aria-hidden="true">*</span>
                </Label>
                <p id="payment-proof-help" className="text-xs text-muted-foreground">PDF, JPG, PNG, DOC, or DOCX. Maximum 10 MB.</p>
              </div>
              <Input id="payment-proof" name="proof" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" aria-describedby="payment-proof-help" required onChange={(event) => setProof(event.target.files?.[0] ?? null)} />
              {upload.error ? <p role="alert" className="text-sm text-destructive">{upload.error.message}</p> : null}
              {upload.isPending ? <p role="status" className="text-sm text-muted-foreground">Uploading proof…</p> : null}
              <Button type="submit" disabled={upload.isPending} className="justify-self-start"><Upload /> {upload.isPending ? "Uploading…" : "Upload proof"}</Button>
            </form>
          </section>
        ) : null}
        {application.paymentStatus === "PROOF_SUBMITTED" ? <p role="status" className="text-sm text-muted-foreground">Your proof has been received and is awaiting payment verification.</p> : null}
        {application.paymentStatus === "REJECTED" ? <p role="alert" className="text-sm text-destructive">The submitted payment proof was not verified. Review the note above, then upload a corrected proof.</p> : null}

        <section aria-labelledby="uploaded-files-title" className="grid gap-4 border-t border-border pt-5">
          <div className="grid gap-1">
            <h2 id="uploaded-files-title" className="text-base font-semibold text-foreground">Uploaded files</h2>
            <p className="text-sm text-muted-foreground">Files attached to this application.</p>
          </div>
          {application.files.length ? (
            <ul className="grid gap-2">
              {application.files.map((file) => (
                <li key={file.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-1 items-center gap-3 text-sm">
                    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="min-w-0 truncate">{file.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {file.category === "PAYMENT_PROOF" ? "Payment proof" : "Attachment"} · {readableBytes(file.bytes)}
                    </span>
                  </span>
                  <ApplicationFileViewer file={file} portalToken={token} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid gap-1 border-t border-border pt-3">
              <p className="text-sm font-medium text-foreground">No files uploaded yet</p>
              <p className="text-sm text-muted-foreground">
                {application.canUploadProof ? "Your payment receipt will appear here after upload." : "Files attached to your application will appear here."}
              </p>
            </div>
          )}
        </section>

        {application.status === "ACCEPTED" ? (
          <section className="grid gap-4 border-t border-border pt-5">
            {accountCreated || application.accountCreated ? (
              <div className="grid gap-2"><h2 className="text-sm font-semibold text-foreground">Account ready</h2><p className="text-sm text-muted-foreground">Your learner account is set up. Sign in to continue.</p><Button nativeButton={false} render={<Link href="/login" />} className="justify-self-start">Go to sign in <ArrowUpRight /></Button></div>
            ) : application.canCreateAccount ? (
              <form onSubmit={submitAccount} className="grid gap-4 sm:max-w-md">
                <div className="grid gap-1.5"><h2 className="text-base font-semibold text-foreground">Complete account setup</h2><p className="text-sm leading-6 text-muted-foreground">Your application is accepted. Create a password to activate your learner account.</p></div>
                <div className="grid gap-1.5">
                  <Label htmlFor="portal-password">Password</Label>
                  <div className="relative">
                    <Input id="portal-password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="portal-password" onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-1/2 -translate-y-1/2">
                      {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="portal-password-confirm">Confirm password</Label>
                  <div className="relative">
                    <Input id="portal-password-confirm" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"} aria-pressed={showConfirmPassword} aria-controls="portal-password-confirm" onClick={() => setShowConfirmPassword((value) => !value)} className="absolute right-1 top-1/2 -translate-y-1/2">
                      {showConfirmPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                </div>
                {accountError ? <p role="alert" className="text-sm text-destructive">{accountError}</p> : null}
                {account.isPending ? <p role="status" className="text-sm text-muted-foreground">Setting up your account…</p> : null}
                <Button type="submit" disabled={account.isPending} className="justify-self-start"><UserPlus aria-hidden="true" />{account.isPending ? "Creating account…" : "Create account"}</Button>
              </form>
            ) : <p className="text-sm text-muted-foreground">Your application has been accepted. Sign in with your existing account to continue.</p>}
          </section>
        ) : null}

        {application.status === "REJECTED" ? <p className="border-t border-border pt-5 text-sm text-muted-foreground">This application is closed. Contact admissions if you need help.</p> : null}
      </CardContent>
    </Card>
  );
}
