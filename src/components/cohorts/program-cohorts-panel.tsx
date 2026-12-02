"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { useCreateProgramCohort, useProgramCohorts, type ProgramCohort } from "@/features/cohorts";
import { ReusableDataTable, type ReusableDataTableColumn } from "@/components/shared/reusable-data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function formatDate(value: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
}

function statusVariant(status: string) {
  if (status === "ACTIVE" || status === "COMPLETED") return "success-light" as const;
  if (status === "CANCELLED") return "destructive-light" as const;
  return "warning-light" as const;
}

export function ProgramCohortsPanel({ programId, canManage }: { programId: string; canManage: boolean }) {
  const cohortsQuery = useProgramCohorts(programId);
  const createCohort = useCreateProgramCohort(programId);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const cohorts = cohortsQuery.data?.data ?? [];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    createCohort.mutate({
      name: String(values.get("name") ?? "").trim(),
      startsAt: String(values.get("startsAt") ?? ""),
      endsAt: String(values.get("endsAt") ?? ""),
    }, { onSuccess: () => form.reset() });
  }

  const columns: ReusableDataTableColumn<ProgramCohort>[] = [
    {
      id: "cohort",
      header: "Cohort",
      cell: (cohort) => <Link className="font-medium text-primary hover:underline" href={`/dashboard/cohorts/${cohort.id}`}>{cohort.name}</Link>,
    },
    { id: "schedule", header: "Schedule", cell: (cohort) => `${formatDate(cohort.startsAt)} - ${formatDate(cohort.endsAt)}` },
    { id: "status", header: "Status", cell: (cohort) => <Badge variant={statusVariant(cohort.status)}>{cohort.status.toLowerCase()}</Badge> },
    { id: "learners", header: "Learners", cell: (cohort) => <span className="tabular-nums">{cohort._count.members}</span> },
  ];

  return (
    <section className="grid min-w-0 gap-3" aria-labelledby="program-cohorts-heading">
      <div>
        <h3 id="program-cohorts-heading" className="text-sm font-semibold">Program cohorts <span className="text-muted-foreground">({cohorts.length})</span></h3>
        <p className="text-sm text-muted-foreground">Schedule learner groups across this program&apos;s courses.</p>
      </div>

      {canManage ? (
        <form onSubmit={submit} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[minmax(12rem,1.2fr)_minmax(9rem,1fr)_minmax(9rem,1fr)_auto] sm:items-end">
          <div className="grid min-w-0 gap-2">
            <Label htmlFor={`cohort-name-${programId}`}>Cohort name</Label>
            <Input ref={nameRef} id={`cohort-name-${programId}`} name="name" placeholder="e.g. Cohort 2027 / Q1" minLength={2} maxLength={100} required />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor={`cohort-start-${programId}`}>Starts</Label>
            <Input id={`cohort-start-${programId}`} name="startsAt" type="date" />
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor={`cohort-end-${programId}`}>Ends</Label>
            <Input id={`cohort-end-${programId}`} name="endsAt" type="date" />
          </div>
          <Button type="submit" disabled={createCohort.isPending}>
            <Plus aria-hidden="true" />
            {createCohort.isPending ? "Creating..." : "Create cohort"}
          </Button>
        </form>
      ) : null}

      {createCohort.isError ? <p role="alert" className="text-sm text-destructive">{createCohort.error.message}</p> : null}
      {cohortsQuery.isError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <span>{cohortsQuery.error.message}</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void cohortsQuery.refetch()}>Retry</Button>
        </div>
      ) : (
        <ReusableDataTable
          data={cohorts}
          columns={columns}
          getRowId={(cohort) => cohort.id}
          ariaLabel="Program cohorts"
          isLoading={cohortsQuery.isLoading}
          emptyState={
            <EmptyState
              icon={CalendarDays}
              title="No cohorts yet"
              description="Create a cohort to schedule this program's courses."
              action={canManage ? <Button type="button" variant="outline" onClick={() => nameRef.current?.focus()}>Create cohort</Button> : undefined}
            />
          }
        />
      )}
    </section>
  );
}
