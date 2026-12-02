"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs } from "@base-ui/react/tabs";
import { BookOpen, GraduationCap, Plus } from "lucide-react";
import { useAddLesson } from "@/features/courses";
import {
  ReusableDataTable,
  type ReusableDataTableColumn,
} from "@/components/shared/reusable-data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type CourseLessonRow = {
  id: string;
  title: string;
  description: string | null;
  status: string;
};

export type CourseTraineeRow = {
  id: string;
  name: string;
  email: string | null;
  cohortName: string | null;
  status: string;
  appliedAt: string;
};

export function CourseManagementTabs({
  lessons,
  trainees,
  courseId,
  canViewTrainees,
  canManageLessons,
}: {
  lessons: CourseLessonRow[];
  trainees: CourseTraineeRow[];
  courseId: string;
  canViewTrainees: boolean;
  canManageLessons: boolean;
}) {
  const router = useRouter();
  const addLesson = useAddLesson(courseId);
  const [lessonDialogOpen, setLessonDialogOpen] = React.useState(false);

  function submitLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    addLesson.mutate(
      {
        title: String(formData.get("title") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim(),
      },
      {
        onSuccess: () => {
          setLessonDialogOpen(false);
          router.refresh();
        },
      },
    );
  }

  const lessonColumns: ReusableDataTableColumn<CourseLessonRow>[] = [
    {
      id: "lesson",
      header: "Lesson",
      cell: (lesson) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{lesson.title}</p>
          {lesson.description ? (
            <p className="max-w-xl truncate text-muted-foreground">{lesson.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (lesson) => (
        <Badge variant={lesson.status === "PUBLISHED" ? "success-light" : "outline"}>
          {lesson.status === "PUBLISHED" ? "Published" : "Draft"}
        </Badge>
      ),
    },
  ];

  const traineeColumns: ReusableDataTableColumn<CourseTraineeRow>[] = [
    {
      id: "trainee",
      header: "Trainee",
      cell: (trainee) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{trainee.name}</p>
          <p className="truncate text-muted-foreground">{trainee.email || "No email on record"}</p>
        </div>
      ),
    },
    {
      id: "cohort",
      header: "Cohort",
      cell: (trainee) => trainee.cohortName || "Not assigned",
    },
    {
      id: "status",
      header: "Status",
      cell: (trainee) => (
        <Badge variant="success-light">
          {trainee.status === "COMPLETED" ? "Completed" : trainee.status === "APPROVED" ? "Approved" : "Active"}
        </Badge>
      ),
    },
    {
      id: "enrolled",
      header: "Applied",
      cell: (trainee) => trainee.appliedAt,
    },
  ];

  return (
    <Dialog
      open={lessonDialogOpen}
      onOpenChange={(open) => {
        if (open && addLesson.isPending) return;
        setLessonDialogOpen(open);
        if (open) addLesson.reset();
      }}
    >
      <Tabs.Root defaultValue="lessons" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border">
          <Tabs.List
            aria-label="Course management sections"
            activateOnFocus
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto"
          >
            <Tabs.Tab
              value="lessons"
              className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[active]:border-primary data-[active]:text-primary"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              Lessons <span className="tabular-nums">{lessons.length}</span>
            </Tabs.Tab>
            {canViewTrainees ? (
              <Tabs.Tab
                value="trainees"
                className="inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[active]:border-primary data-[active]:text-primary"
              >
                <GraduationCap className="size-4" aria-hidden="true" />
                Enrolled trainees <span className="tabular-nums">{trainees.length}</span>
              </Tabs.Tab>
            ) : null}
          </Tabs.List>
          {canManageLessons ? (
            <DialogTrigger
              render={<Button type="button" size="sm" className="shrink-0" disabled={addLesson.isPending} />}
            >
              <Plus aria-hidden="true" />
              Add lesson
            </DialogTrigger>
          ) : null}
        </div>

        <Tabs.Panel value="lessons" className="min-w-0 outline-none">
          <ReusableDataTable
            data={lessons}
            columns={lessonColumns}
            getRowId={(lesson) => lesson.id}
            ariaLabel="Course lessons"
            initialPageSize={10}
            pageSizeOptions={[10, 20, 50]}
            emptyState={
              <EmptyState
                icon={BookOpen}
                title="No lessons yet"
                description="Lessons added to this course will appear here."
                action={canManageLessons ? (
                  <DialogTrigger render={<Button type="button" variant="outline" disabled={addLesson.isPending} />}>Add a lesson</DialogTrigger>
                ) : undefined}
              />
            }
          />
        </Tabs.Panel>

        {canViewTrainees ? (
          <Tabs.Panel value="trainees" className="min-w-0 outline-none">
            <ReusableDataTable
              data={trainees}
              columns={traineeColumns}
              getRowId={(trainee) => trainee.id}
              ariaLabel="Enrolled trainees"
              initialPageSize={10}
              pageSizeOptions={[10, 20, 50]}
              emptyState={
                <EmptyState
                  icon={GraduationCap}
                  title="No enrolled trainees"
                  description="Approved learners will appear here when they join this course."
                  action={<Button variant="outline" nativeButton={false} render={<Link href="/dashboard/learners" />}>Open learner roster</Button>}
                />
              }
            />
          </Tabs.Panel>
        ) : null}
      </Tabs.Root>

      {canManageLessons ? (
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add lesson</DialogTitle>
            <DialogDescription>Add a lesson to this course curriculum.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submitLesson} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="course-lesson-title">Lesson title</Label>
              <Input
                id="course-lesson-title"
                name="title"
                placeholder="e.g. Introduction to System Architecture"
                required
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="course-lesson-description">Description</Label>
              <Textarea
                id="course-lesson-description"
                name="description"
                placeholder="What key concepts will learners discover?"
                rows={4}
              />
            </div>
            {addLesson.isError ? (
              <p role="alert" className="text-sm text-destructive">{addLesson.error.message}</p>
            ) : null}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" disabled={addLesson.isPending} />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={addLesson.isPending}>
                {addLesson.isPending ? "Adding..." : "Add lesson"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
