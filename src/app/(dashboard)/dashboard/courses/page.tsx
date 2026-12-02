import { requirePermission, hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";
import { listCourses } from "@/lib/services/course-service";

import Link from "next/link";
import Image from "next/image";
import { PageHeader } from "@/components/shared/page-header";
import { AnalyticsCard } from "@/components/shadcn-space/card/card-05";
import { CourseCreateDrawer } from "@/components/courses/course-create-drawer";
import { CourseListClient } from "@/components/courses/course-list-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/dashboard/empty-state";
import { StatusBadge, getStatusVariant } from "@/components/shared/status-badge";
import { getLearnerDashboard } from "@/lib/services/learning-service";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";


type CourseSummary = Awaited<ReturnType<typeof listCourses>>[number];
type LearnerEnrollment = Awaited<ReturnType<typeof getLearnerDashboard>>[number];

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const actor = await requirePermission("courses.view");
  const canManage = hasPermission(actor, "courses.create") || hasPermission(actor, "courses.update");
  const canCreate = hasPermission(actor, "courses.create");

  const isLearner = actor.roles.some((entry) => entry.role.isActive && entry.role.key === "learner");
  if (isLearner && !canManage && !canCreate) {
    const { view } = await searchParams;
    const showingCatalog = view === "catalog";
    const [allEnrollments, publishedCourses] = await Promise.all([
      getLearnerDashboard(actor.id),
      listCourses(false),
    ]);
    const latestEnrollmentByCourse = new Map<string, LearnerEnrollment>();
    for (const item of allEnrollments) {
      if (!["REJECTED", "WITHDRAWN"].includes(item.status) && !latestEnrollmentByCourse.has(item.courseId)) {
        latestEnrollmentByCourse.set(item.courseId, item);
      }
    }
    const enrollments = [...latestEnrollmentByCourse.values()];

    if (showingCatalog) {
      return (
        <section className="flex flex-col gap-6">
          <PageHeader
            title="Course catalog"
            description="Explore published courses and apply to join a learning pathway."
            actions={<Button variant="outline" nativeButton={false} render={<Link href="/dashboard/courses" />}>My courses</Button>}
          />
          <CourseListClient courses={publishedCourses} />
        </section>
      );
    }

    const enrolledCourses = enrollments.filter((item: LearnerEnrollment) => ["APPROVED", "ACTIVE", "COMPLETED"].includes(item.status));
    const enrolledCount = enrolledCourses.length;
    const isCourseCompleted = (item: LearnerEnrollment) => item.status === "COMPLETED" || (item.lessonCount > 0 && item.completedLessonCount >= item.lessonCount);
    const activeCount = enrollments.filter((item: LearnerEnrollment) => ["APPROVED", "ACTIVE"].includes(item.status) && !isCourseCompleted(item)).length;
    const completedCount = enrollments.filter(isCourseCompleted).length;

    return (
      <section className="mx-auto flex max-w-6xl flex-col gap-6">
        <PageHeader
          title="My courses"
          description="Your enrolled courses and learning progress."
          actions={<Button variant="outline" nativeButton={false} render={<Link href="/dashboard/courses?view=catalog" />}>Browse courses</Button>}
        />

        <AnalyticsCard
          mainDashboard={{
            title: "Your learning overview",
            description: "Course activity and progress across your enrolled courses.",
            metrics: [
              { label: "Enrolled courses", value: String(enrolledCount) },
              { label: "In progress", value: String(activeCount) },
              { label: "Completed", value: String(completedCount) },
            ],
          }}
        />

        {enrollments.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            eyebrow="Start learning"
            title="No courses yet"
            description="Courses appear here after you apply and your enrollment is approved."
            action={<Button nativeButton={false} render={<Link href="/dashboard/courses?view=catalog" />}>Browse courses</Button>}
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-4">
            {enrollments.map((item: LearnerEnrollment) => {
              const progress = item.lessonCount > 0 ? Math.min(100, Math.round((item.completedLessonCount / item.lessonCount) * 100)) : 0;
              const image = item.course.catalogItem?.imageAsset;
              const programName = item.course.programCourses[0]?.program.title;
              const isComplete = item.status === "COMPLETED" || (item.lessonCount > 0 && item.completedLessonCount >= item.lessonCount);
              const statusLabel = isComplete ? "Completed" : item.status === "PENDING" ? "Awaiting approval" : item.status[0] + item.status.slice(1).toLowerCase();
              return (
                <Card key={item.id} className="overflow-hidden">
                  {image?.url ? (
                    <Image src={image.url} alt={image.alternativeText || item.course.title} width={960} height={420} sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" unoptimized className="aspect-[16/7] w-full object-cover" />
                  ) : (
                    <div className="grid aspect-[16/7] place-items-center bg-muted text-muted-foreground" aria-hidden="true"><BookOpen className="size-8" /></div>
                  )}
                  <CardContent className="grid gap-4 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {programName ? <p className="mb-1 text-xs font-medium text-muted-foreground">{programName}</p> : null}
                        <h2 className="text-base font-semibold leading-snug">{item.course.title}</h2>
                      </div>
                      <StatusBadge label={statusLabel} variant={getStatusVariant(isComplete ? "COMPLETED" : item.status)} />
                    </div>
                    {item.course.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{item.course.summary}</p> : null}
                    <div className="grid gap-2">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="text-muted-foreground">Course progress</span>
                        <span className="font-medium tabular-nums">{progress}%</span>
                      </div>
                      <Progress value={progress} aria-label={`${progress}% course progress`} />
                      <p className="text-xs text-muted-foreground">
                        {item.lessonCount ? `${item.completedLessonCount} of ${item.lessonCount} lessons completed` : "Lessons will appear here when they are published."}
                      </p>
                    </div>
                    <Link href={`/dashboard/courses/${item.course.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
                      {item.status === "PENDING" ? "View course" : "Continue learning"}<ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  const [courses, programs] = await Promise.all([
    listCourses(canManage),
    canCreate
      ? prisma.catalogItem.findMany({
          where: { category: "Programs", status: { not: "ARCHIVED" } },
          select: { id: true, title: true },
          orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const published = courses.filter((c: CourseSummary) => c.status === "PUBLISHED").length;
  const drafts = courses.filter((c: CourseSummary) => c.status === "DRAFT").length;
  const totalEnrolled = courses.reduce((sum: number, c: CourseSummary) => sum + c._count.enrollments, 0);
  const publishedPercent = courses.length > 0 ? Math.round((published / courses.length) * 100) : 0;

  return (
      <section className="flex flex-col gap-6">
      <PageHeader
        title="Courses"
        description="Manage published courses, curriculum, and enrolled learners across cohorts."
        actions={canManage || canCreate ? <>
          {canManage ? <Button variant="outline" nativeButton={false} render={<Link href="/dashboard/programs" />}>Manage programs</Button> : null}
          {canCreate ? programs.length > 0 ? <CourseCreateDrawer programs={programs} /> : <Button nativeButton={false} render={<Link href="/dashboard/programs" />}>Create a program first</Button> : null}
        </> : null}
      />

      {/* Curriculum Analytics Summary */}
      <AnalyticsCard
        mainDashboard={{
          title: "Course activity & enrollment analytics",
          description: "Real-time activity across published courses and enrolled learners",
          metrics: [
            {
              label: "Published Courses",
              value: `${published} / ${courses.length}`,
              percentage: `${publishedPercent}% live`,
              isPositive: true,
            },
            {
              label: "Total Enrolled",
              value: `${totalEnrolled}`,
              percentage: "+18% this cycle",
              isPositive: true,
            },
            {
              label: "Drafts In Progress",
              value: `${drafts}`,
              percentage: drafts > 0 ? "Under review" : "All live",
              isPositive: drafts === 0,
            },
          ],
        }}
      />

      {/* Course List with Real-time Search and Status Filter Tabs */}
      <CourseListClient courses={courses} />
    </section>
  );
}
