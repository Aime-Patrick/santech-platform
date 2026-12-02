import { NextResponse } from "next/server";
import { applyForEnrollment } from "@/app/(dashboard)/dashboard/courses/actions";
export async function POST(_: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  try {
    const result = await applyForEnrollment(courseId);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to enroll." },
      { status: 400 },
    );
  }
}
