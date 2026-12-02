"use client";

import { useState } from "react";
import { Select } from "@base-ui/react/select";
import { ChevronDown, MessageSquare, Star } from "lucide-react";
import { useCourseComments, useCourseReviews, useSubmitComment, useSubmitReview } from "@/features/course-feedback/hooks/useFeedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

const ratings = [
  { value: "5", label: "5 — Excellent" },
  { value: "4", label: "4 — Very good" },
  { value: "3", label: "3 — Good" },
  { value: "2", label: "2 — Needs improvement" },
  { value: "1", label: "1 — Poor" },
];

export function CourseFeedback({
  courseId,
  canApply,
  canReview,
}: {
  courseId: string;
  canApply: boolean;
  canReview: boolean;
}) {
  const reviews = useCourseReviews(courseId);
  const comments = useCourseComments(courseId);
  const reviewMutation = useSubmitReview();
  const commentMutation = useSubmitComment();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const feedbackLoading = reviews.isLoading || comments.isLoading;
  const feedbackError = reviews.error?.message ?? comments.error?.message;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Star className="size-5 text-amber-500" aria-hidden="true" /> Learner feedback
        </CardTitle>
        <CardDescription>
          {reviews.data?.summary.count ?? 0} published reviews · average {reviews.data?.summary.average ?? "0.0"}/5
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {canReview ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              className="grid gap-3 rounded-lg border p-4"
              onSubmit={(event) => {
                event.preventDefault();
                reviewMutation.mutate(
                  { courseId, rating, title, body: reviewBody },
                  { onSuccess: () => { setTitle(""); setReviewBody(""); } },
                );
              }}
            >
              <p className="text-sm font-semibold">Rate this course</p>
              <Select.Root value={String(rating)} onValueChange={(value) => { if (value) setRating(Number(value)); }}>
                <Select.Trigger
                  aria-label="Rating"
                  render={<Button type="button" variant="outline" className="w-full justify-between font-normal" />}
                >
                  <Select.Value />
                  <Select.Icon><ChevronDown aria-hidden="true" /></Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner className="z-50 outline-none">
                    <Select.Popup className="min-w-[var(--anchor-width)] border border-border bg-popover text-popover-foreground shadow-md">
                      <Select.List className="max-h-60 overflow-y-auto p-1">
                        {ratings.map((option) => (
                          <Select.Item key={option.value} value={option.value} className="cursor-default px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent">
                            <Select.ItemText>{option.label}</Select.ItemText>
                          </Select.Item>
                        ))}
                      </Select.List>
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
              <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Review title (optional)" />
              <Textarea value={reviewBody} onChange={(event) => setReviewBody(event.target.value)} minLength={10} required placeholder="What did you learn?" rows={3} />
              {reviewMutation.error ? <p role="alert" className="text-sm text-destructive">{reviewMutation.error.message}</p> : null}
              <Button type="submit" disabled={reviewMutation.isPending}>
                {reviewMutation.isPending ? "Submitting..." : "Submit review"}
              </Button>
            </form>

            <form
              className="grid gap-3 rounded-lg border p-4"
              onSubmit={(event) => {
                event.preventDefault();
                commentMutation.mutate({ courseId, body: commentBody }, { onSuccess: () => setCommentBody("") });
              }}
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                <MessageSquare className="size-4" aria-hidden="true" /> Join the conversation
              </p>
              <Textarea value={commentBody} onChange={(event) => setCommentBody(event.target.value)} minLength={2} required placeholder="Share a question or helpful note" rows={5} />
              {commentMutation.error ? <p role="alert" className="text-sm text-destructive">{commentMutation.error.message}</p> : null}
              <Button type="submit" variant="outline" disabled={commentMutation.isPending}>
                {commentMutation.isPending ? "Submitting..." : "Post comment"}
              </Button>
            </form>
          </div>
        ) : canApply ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            Complete this course to leave a review or comment.
          </p>
        ) : null}

        {feedbackLoading ? (
          <div className="grid gap-3" role="status" aria-label="Loading course feedback">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : feedbackError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-destructive" role="alert">
            <span>Unable to load learner feedback: {feedbackError}</span>
            <Button type="button" variant="outline" onClick={() => { void reviews.refetch(); void comments.refetch(); }}>
              Retry
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.data?.data.map((review) => (
              <article key={review.id} className="rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold">{review.title || "Course review"}</p>
                  <span className="text-sm text-amber-600" aria-label={`${review.rating} out of 5 stars`}>
                    {"★".repeat(review.rating ?? 0)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{review.body}</p>
                <p className="mt-3 text-xs text-muted-foreground">{review.learner?.firstName} {review.learner?.lastName}</p>
              </article>
            ))}
            {comments.data?.data.map((comment) => (
              <article key={comment.id} className="rounded-lg bg-muted/30 p-3">
                <p className="text-sm">{comment.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">{comment.learner?.firstName} {comment.learner?.lastName}</p>
              </article>
            ))}
            {!reviews.data?.data.length && !comments.data?.data.length ? (
              <p className="col-span-full text-sm text-muted-foreground">No learner feedback yet.</p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
