"use client";

import * as React from "react";
import { useAddLesson, useAssignInstructor, useUpdateCourseStatus } from "@/features/courses";

type Kind = "status" | "lesson" | "instructor";

export function CourseMutationForm({
  kind,
  courseId,
  children,
  className,
}: {
  kind: Kind;
  courseId: string;
  children: React.ReactNode;
  className?: string;
}) {
  const status = useUpdateCourseStatus(courseId);
  const lesson = useAddLesson(courseId);
  const instructor = useAssignInstructor(courseId);
  const pending = status.isPending || lesson.isPending || instructor.isPending;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    if (kind === "status") status.mutate(value("status"));
    else if (kind === "lesson") lesson.mutate({ title: value("title"), description: value("description"), content: value("content") });
    else instructor.mutate(value("instructorId"));
  }

  return <form onSubmit={submit} className={className} data-pending={pending || undefined}>{children}</form>;
}
