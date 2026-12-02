"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWebsiteEntries, type WebsiteEntry } from "@/features/website-content";

export type DrivingChangeSectionKey = "impact" | "career";

export type DrivingChangeTopicOption = {
  topicId: string;
  sectionKey: DrivingChangeSectionKey;
  label: string;
  subtitle: string;
  sortOrder: number;
};

function topicFromEntry(entry: WebsiteEntry): DrivingChangeTopicOption | null {
  if (!entry.payload || typeof entry.payload !== "object" || Array.isArray(entry.payload)) return null;
  const payload = entry.payload as Record<string, unknown>;
  if (
    typeof payload.topicId !== "string" ||
    !payload.topicId.trim() ||
    (payload.sectionKey !== "impact" && payload.sectionKey !== "career") ||
    typeof payload.label !== "string" ||
    !payload.label.trim()
  ) return null;

  return {
    topicId: payload.topicId,
    sectionKey: payload.sectionKey,
    label: payload.label,
    subtitle: typeof payload.subtitle === "string" ? payload.subtitle : "",
    sortOrder: typeof payload.sortOrder === "number" ? payload.sortOrder : 0,
  };
}

export function DrivingChangeSectionField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (sectionKey: DrivingChangeSectionKey) => void;
}) {
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="text-xs font-medium text-foreground">Section</legend>
      <div className="flex flex-wrap gap-2">
        {([
          ["impact", "Impact in action"],
          ["career", "Career outreach"],
        ] as const).map(([sectionKey, label]) => (
          <Button
            key={sectionKey}
            type="button"
            size="sm"
            variant={value === sectionKey ? "default" : "outline"}
            aria-pressed={value === sectionKey}
            disabled={disabled}
            onClick={() => onChange(sectionKey)}
          >
            {label}
          </Button>
        ))}
      </div>
      <span className="text-xs text-muted-foreground">
        The website uses this section to group the story or topic.
      </span>
    </fieldset>
  );
}

export function DrivingChangeTopicField({
  sectionKey,
  value,
  disabled,
  onChange,
}: {
  sectionKey: DrivingChangeSectionKey;
  value: string;
  disabled: boolean;
  onChange: (topic: DrivingChangeTopicOption) => void;
}) {
  const topicsQuery = useWebsiteEntries("driving-change-topic");
  const topics = (topicsQuery.data?.data ?? [])
    .filter((entry) => entry.status === "PUBLISHED")
    .map(topicFromEntry)
    .filter((topic): topic is DrivingChangeTopicOption => topic !== null)
    .filter((topic) => topic.sectionKey === sectionKey)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));

  return (
    <fieldset className="grid min-w-0 gap-2 sm:col-span-2">
      <legend className="text-xs font-medium text-foreground">Website topic</legend>
      <p className="text-xs text-muted-foreground">
        Stories only appear under the published topic they are assigned to.
      </p>
      {topicsQuery.isLoading ? (
        <div className="grid gap-2" role="status" aria-label="Loading published topics">
          <Skeleton className="h-8 w-full max-w-sm" />
          <Skeleton className="h-4 w-56" />
        </div>
      ) : topicsQuery.isError ? (
        <div className="grid gap-2" role="alert">
          <p className="text-sm text-destructive">Topics could not be loaded.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => void topicsQuery.refetch()}>
            Retry
          </Button>
        </div>
      ) : topics.length === 0 ? (
        <div className="grid gap-1">
          <p className="text-sm text-muted-foreground">
            No published topics exist in this section yet.
          </p>
          <Link
            href="/dashboard/website-content?type=driving-change-topic"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Create and publish a topic
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Published topics">
          {topics.map((topic) => (
            <Button
              key={topic.topicId}
              type="button"
              size="sm"
              variant={value === topic.topicId ? "default" : "outline"}
              aria-pressed={value === topic.topicId}
              disabled={disabled}
              title={topic.subtitle || undefined}
              onClick={() => onChange(topic)}
            >
              {topic.label}
            </Button>
          ))}
        </div>
      )}
      {value && !topics.some((topic) => topic.topicId === value) && !topicsQuery.isLoading && !topicsQuery.isError ? (
        <p className="text-xs text-destructive">
          The current topic is not published in this section. Choose a published topic before publishing.
        </p>
      ) : null}
    </fieldset>
  );
}
