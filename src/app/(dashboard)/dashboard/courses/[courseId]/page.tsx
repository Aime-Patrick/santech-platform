import { CourseMutationForm } from "@/components/courses/course-mutation-form";
import { CourseEnrollmentAction } from "@/components/courses/course-enrollment-action";
import { Select } from "@base-ui/react/select";
import Link from "next/link";
import { LessonCompleteButton } from "@/components/courses/lesson-complete-button";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  GraduationCap,
  Users,
} from "lucide-react";
import { hasPermission, requirePermission } from "@/lib/authorization/permissions";
import { getCourseById, getLearnerEnrollment } from "@/lib/services/course-service";
import {
  getCompletedLessonIds,
  getCourseEnrolledTrainees,
} from "@/lib/services/learning-service";
import { listInstructors } from "@/lib/services/instructor-service";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { CourseFeedback } from "@/components/courses/course-feedback";
import { CourseManagementTabs } from "@/components/courses/course-management-tabs";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const actor = await requirePermission("courses.view");
  const canManage = hasPermission(actor, "courses.update");
  const canManageLessons = hasPermission(actor, "lessons.manage");
  const canManageCohorts = hasPermission(actor, "cohorts.manage");
  const canViewTrainees =
    hasPermission(actor, "learners.view") ||
    hasPermission(actor, "enrollments.review") ||
    canManageCohorts;
  const isLearner = actor.roles.some((entry) => entry.role.isActive && entry.role.key === "learner");
  const canApply = isLearner && hasPermission(actor, "enrollments.apply") && !canManage;
  const course = await getCourseById(courseId, canManageLessons);
  if (!course) notFound();

  const enrollment = canApply ? await getLearnerEnrollment(course.id, actor.id) : null;
  const canLearn = enrollment && ["APPROVED", "ACTIVE", "COMPLETED"].includes(enrollment.status);

  const [completedLessonRecords, enrolledTrainees, instructors] = await Promise.all([
    canLearn ? getCompletedLessonIds(course.id, actor.id) : Promise.resolve([]),
    canViewTrainees ? getCourseEnrolledTrainees(course.id) : Promise.resolve([]),
    canManage ? listInstructors() : Promise.resolve([]),
  ]);

  const completedLessonIds = new Set(completedLessonRecords.map((record: { lessonId: string }) => record.lessonId));
  if (course.status !== "PUBLISHED" && !canManage) notFound();

  const completedCount = completedLessonIds.size;
  const totalLessons = course.lessons.length;
  const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
  const showSidebar = canApply || (canManage && instructors.length > 0);
  const showManagementTabs = !isLearner || canManage || canManageLessons || canManageCohorts || canViewTrainees;

  return (
    <div className="space-y-6">
      {/* Navigation bar */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          <span>Back to courses</span>
        </Link>
      </div>

      {/* Main Course Header Card */}
      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {canManage || canManageLessons || canManageCohorts ? "Course management" : "Learning pathway"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  course.status === "PUBLISHED"
                    ? "default"
                    : course.status === "DRAFT"
                    ? "secondary"
                    : "outline"
                }
              >
                {course.status}
              </Badge>
              {course.level && (
                <Badge variant="outline" className="font-normal">
                  {course.level}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {course.title}
            </h1>
            <CardDescription className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {course.description || course.summary || "This learning pathway is being prepared."}
            </CardDescription>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
              {course.status !== "PUBLISHED" && (
                <CourseMutationForm kind="status" courseId={course.id}>
                  <input type="hidden" name="status" value="PUBLISHED" />
                  <Button type="submit" size="sm">
                    Publish
                  </Button>
                </CourseMutationForm>
              )}
              {course.status !== "DRAFT" && (
                <CourseMutationForm kind="status" courseId={course.id}>
                  <input type="hidden" name="status" value="DRAFT" />
                  <Button type="submit" size="sm" variant="outline">
                    Move to draft
                  </Button>
                </CourseMutationForm>
              )}
              {course.status !== "ARCHIVED" && (
                <CourseMutationForm kind="status" courseId={course.id}>
                  <input type="hidden" name="status" value="ARCHIVED" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    Archive
                  </Button>
                </CourseMutationForm>
              )}
            </div>
          )}
        </CardHeader>

        <Separator />

        <CardContent className="flex flex-wrap items-center gap-6 pt-4 text-xs text-muted-foreground sm:text-sm">
          <div className="inline-flex items-center gap-2">
            <BookOpen className="size-4 text-muted-foreground" />
            <span>
            <strong className="font-semibold text-foreground">{course.lessons.length}</strong> lessons
            </span>
          </div>
          <div className="inline-flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <span>
              <strong className="font-semibold text-foreground">{course._count.enrollments}</strong> learners
            </span>
          </div>
          {course.durationWeeks ? (
            <div className="inline-flex items-center gap-2">
              <Clock3 className="size-4 text-muted-foreground" />
              <span>
                <strong className="font-semibold text-foreground">{course.durationWeeks}</strong> weeks
              </span>
            </div>
          ) : null}
          {course.instructors.length > 0 && (
            <div className="inline-flex items-center gap-2">
              <GraduationCap className="size-4 text-muted-foreground" />
              <span>
                Instructor:{" "}
                <strong className="font-semibold text-foreground">
                  {course.instructors
                    .map((record: (typeof course.instructors)[number]) => `${record.instructor.firstName} ${record.instructor.lastName}`)
                    .join(", ")}
                </strong>
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Two column layout */}
      <div className="grid gap-6">
        {/* Left Column: Lessons and Cohorts */}
        <div className="space-y-6">
          {showManagementTabs ? (
            <CourseManagementTabs
              lessons={course.lessons.map((lesson: (typeof course.lessons)[number]) => ({
                id: lesson.id,
                title: lesson.title,
                description: lesson.description,
                status: lesson.status,
              }))}
              trainees={enrolledTrainees.map((enrollment: (typeof enrolledTrainees)[number]) => ({
                id: enrollment.id,
                name: `${enrollment.learner.firstName} ${enrollment.learner.lastName}`.trim(),
                email: enrollment.learner.email,
                cohortName: enrollment.cohort?.name ?? null,
                status: enrollment.status,
                appliedAt: enrollment.appliedAt.toLocaleDateString("en", {
                  timeZone: "Africa/Kigali",
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                }),
              }))}
              courseId={course.id}
              canViewTrainees={canViewTrainees}
              canManageLessons={canManageLessons}
            />
          ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <div>
                <CardTitle className="text-lg font-semibold">Course Curriculum</CardTitle>
                <CardDescription>Structured lessons and progression for this course</CardDescription>
              </div>
              <Badge variant="outline">{course.lessons.length} total</Badge>
            </CardHeader>
            <Separator />
            <CardContent className="pt-4">
              {course.lessons.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No lessons have been added to this course yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {course.lessons.map((lesson: (typeof course.lessons)[number]) => {
                    const completed = completedLessonIds.has(lesson.id);
                    return (
                      <div key={lesson.id} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
                        <span
                          className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                            completed
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {completed ? (
                            <CheckCircle2 className="size-4 text-primary" />
                          ) : (
                            String(lesson.sortOrder).padStart(2, "0")
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-foreground">{lesson.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {lesson.description || "Lesson content will be accessible in the learning portal."}
                          </p>
                        </div>
                        {canLearn ? (
                          completed ? (
                            <Badge variant="outline" className="self-center font-medium text-primary">
                              Complete
                            </Badge>
                          ) : (
                            <div className="self-center"><LessonCompleteButton lessonId={lesson.id} /></div>
                          )
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          )}

        </div>

        {/* Learner and management panels render only when the viewer can use them. */}
        {showSidebar ? <div className="flex min-w-0 flex-col gap-6">
          {canApply ? <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Your Pathway</CardTitle>
              <CardDescription>Enrollment and progress overview</CardDescription>
            </CardHeader>

            <Separator />

            <CardContent className="space-y-4 pt-4">
              {enrollment ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                      <CheckCircle2 className="size-5" />
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold capitalize text-foreground">
                        Enrollment {enrollment.status.toLowerCase()}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Applied {enrollment.appliedAt.toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {canLearn && totalLessons > 0 && (
                    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                      <div className="flex justify-between text-xs font-medium text-foreground">
                        <span>Progress</span>
                        <span>
                          {completedCount} of {totalLessons} ({progressPercent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Your application is recorded. Review modules, join scheduled cohorts, and mark lessons complete as you progress.
                  </p>
                </div>
              ) : canApply ? (
                <div className="grid gap-4">
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">Ready to begin?</h4>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Request a place in this course. Admissions will review your request.
                    </p>
                  </div>
                  <CourseEnrollmentAction courseId={course.id} />
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Your account has preview access to this curriculum.
                </p>
              )}
            </CardContent>
          </Card> : null}

          {canManage && instructors.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Course setup</CardTitle>
                <CardDescription>Assign the instructor for this course.</CardDescription>
              </CardHeader>
              <CardContent>
                <CourseMutationForm kind="instructor" courseId={course.id} className="flex flex-col gap-3">
                  <Label htmlFor="course-instructor">Instructor</Label>
                  <Select.Root name="instructorId" defaultValue="">
                    <Select.Trigger
                      id="course-instructor"
                      render={<Button type="button" variant="outline" className="w-full justify-between font-normal" />}
                    >
                      <Select.Value placeholder="Select an instructor" />
                      <Select.Icon><ChevronDown aria-hidden="true" /></Select.Icon>
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Positioner className="z-50 outline-none">
                        <Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground shadow-md">
                          <Select.List className="max-h-60 overflow-y-auto p-1">
                            {instructors.map((instructor: (typeof instructors)[number]) => (
                              <Select.Item key={instructor.id} value={instructor.id} className="cursor-default px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent">
                                <Select.ItemText>{instructor.firstName} {instructor.lastName} ({instructor.email})</Select.ItemText>
                              </Select.Item>
                            ))}
                          </Select.List>
                        </Select.Popup>
                      </Select.Positioner>
                    </Select.Portal>
                  </Select.Root>
                  <Button type="submit" variant="outline">Assign instructor</Button>
                </CourseMutationForm>
              </CardContent>
            </Card>
          ) : null}

        </div> : null}
      </div>
      <CourseFeedback courseId={course.id} canApply={canApply} canReview={enrollment?.status === "COMPLETED"} />
    </div>
  );
}



