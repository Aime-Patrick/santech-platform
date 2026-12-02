import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Cohorts are created from a program. Open the program to schedule one." },
    { status: 410 },
  );
}
