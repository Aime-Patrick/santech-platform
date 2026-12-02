import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 1000;

export async function GET() {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "learners.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return new Response("firstName,lastName,email,studentId,phone,school\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="learner-import-template.csv"',
      "Cache-Control": "no-store",
    },
  });
}

type ImportRow = {
  rowNumber: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  schoolName: string | null;
  externalRef: string | null;
  errors: string[];
  duplicate: boolean;
};

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z]/g, "");
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function parseWorkbook(buffer: Buffer): ImportRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false, bookVBA: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("The workbook does not contain a worksheet.");
  const sheet = workbook.Sheets[sheetName];
  const sourceRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
  if (sourceRows.length > MAX_ROWS) throw new Error(`Import at most ${MAX_ROWS} learner rows at a time.`);

  return sourceRows.map((raw, index) => {
    const fields = new Map(Object.entries(raw).map(([key, value]) => [normalizeHeader(key), text(value)]));
    const fullName = fields.get("fullname") ?? fields.get("name") ?? "";
    const [firstFromFullName = "", ...lastFromFullName] = fullName.split(/\s+/).filter(Boolean);
    const firstName = fields.get("firstname") || firstFromFullName;
    const lastName = fields.get("lastname") || lastFromFullName.join(" ");
    const email = (fields.get("email") || "").toLowerCase() || null;
    const phone = fields.get("phone") || fields.get("phonenumber") || null;
    const schoolName = fields.get("school") || fields.get("schoolname") || fields.get("institution") || null;
    const externalRef = fields.get("externalref") || fields.get("studentid") || fields.get("registrationnumber") || null;
    const errors: string[] = [];
    if (!firstName) errors.push("First name is required");
    if (!lastName) errors.push("Last name is required");
    if (!email && !externalRef) errors.push("Email or student ID is required");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.push("Email is invalid");
    return { rowNumber: index + 2, firstName, lastName, email, phone, schoolName, externalRef, errors, duplicate: false };
  });
}

async function markDuplicates(rows: ImportRow[]) {
  const seenEmails = new Set<string>();
  const seenRefs = new Set<string>();
  const emails = [...new Set(rows.flatMap((row) => row.email ? [row.email] : []))];
  const refs = [...new Set(rows.flatMap((row) => row.externalRef ? [row.externalRef] : []))];
  const existing = await prisma.learnerProfile.findMany({
    where: { OR: [ ...(emails.length ? [{ email: { in: emails } }] : []), ...(refs.length ? [{ externalRef: { in: refs } }] : []) ] },
    select: { email: true, externalRef: true },
  });
  const existingEmails = new Set(existing.flatMap((row) => row.email ? [row.email.toLowerCase()] : []));
  const existingRefs = new Set(existing.flatMap((row) => row.externalRef ? [row.externalRef] : []));
  for (const row of rows) {
    const repeated = Boolean((row.email && (existingEmails.has(row.email) || seenEmails.has(row.email))) || (row.externalRef && (existingRefs.has(row.externalRef) || seenRefs.has(row.externalRef))));
    row.duplicate = repeated;
    if (row.email) seenEmails.add(row.email);
    if (row.externalRef) seenRefs.add(row.externalRef);
  }
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "learners.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const form = await request.formData();
  const file = form.get("file");
  const mode = form.get("mode");
  if (!(file instanceof File) || !["xlsx", "xls", "csv"].some((extension) => file.name.toLowerCase().endsWith(`.${extension}`))) {
    return NextResponse.json({ error: "Choose an Excel workbook (.xlsx, .xls) or CSV file." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "The file must be between 1 byte and 5 MB." }, { status: 400 });

  let rows: ImportRow[];
  try {
    rows = parseWorkbook(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not read the workbook." }, { status: 400 });
  }
  if (rows.length === 0) return NextResponse.json({ error: "The first worksheet has no learner rows." }, { status: 400 });
  await markDuplicates(rows);

  const validRows = rows.filter((row) => row.errors.length === 0 && !row.duplicate);
  if (mode === "preview") {
    return NextResponse.json({
      preview: {
        total: rows.length,
        ready: validRows.length,
        duplicates: rows.filter((row) => row.duplicate).length,
        invalid: rows.filter((row) => row.errors.length > 0).length,
        rows: rows.slice(0, 12),
      },
    });
  }
  if (mode !== "import") return NextResponse.json({ error: "Choose preview or import mode." }, { status: 400 });
  if (validRows.length === 0) return NextResponse.json({ error: "There are no valid, new learner records to import." }, { status: 400 });

  const programId = text(form.get("programId"));
  const courseId = text(form.get("courseId"));
  const cohortId = text(form.get("cohortId")) || null;
  const link = await prisma.catalogProgramCourse.findUnique({ where: { programId_courseId: { programId, courseId } }, select: { course: { select: { status: true } }, program: { select: { status: true } } } });
  if (!link || link.course.status !== "PUBLISHED" || link.program.status !== "PUBLISHED") return NextResponse.json({ error: "Choose a published course belonging to the selected program." }, { status: 400 });
  if (cohortId && !await prisma.cohort.findFirst({ where: { id: cohortId, OR: [{ programId }, { programId: null, courseId }] } })) return NextResponse.json({ error: "The cohort must belong to the selected program." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    let imported = 0;
    for (const row of validRows) {
      const profile = await tx.learnerProfile.create({
        data: { firstName: row.firstName, lastName: row.lastName, email: row.email, phone: row.phone, schoolName: row.schoolName, externalRef: row.externalRef, source: "IMPORT", createdById: actor.id },
      });
      const enrollment = await tx.enrollment.create({
        data: { learnerId: profile.id, courseId, cohortId, status: "ACTIVE", approvedAt: new Date(), notes: `Imported from ${file.name}` },
        select: { id: true },
      });
      if (cohortId) await tx.cohortMember.create({ data: { cohortId, learnerId: profile.id } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: "learner.imported", entityType: "LearnerProfile", entityId: profile.id, metadata: { programId, courseId, cohortId, enrollmentId: enrollment.id, rowNumber: row.rowNumber } } });
      imported += 1;
    }
    return { imported };
  }, { timeout: 30000 });
  return NextResponse.json({ ...result, skipped: rows.length - result.imported, invalid: rows.filter((row) => row.errors.length > 0).length, duplicates: rows.filter((row) => row.duplicate).length });
}
