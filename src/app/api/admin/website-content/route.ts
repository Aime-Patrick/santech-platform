import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { prisma } from "@/lib/db/prisma";

function isDrivingChangeSection(value: unknown): value is "impact" | "career" {
  return value === "impact" || value === "career";
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function GET(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasAnyPermission(actor, ["courses.create", "courses.update"])) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const url = new URL(request.url);
  const contentType = url.searchParams.get("contentType") ?? undefined;
  const id = url.searchParams.get("id") ?? undefined;
  const entries = await prisma.cmsEntry.findMany({
    where: id ? { id } : contentType ? { contentType } : undefined,
    orderBy: [{ contentType: "asc" }, { updatedAt: "desc" }],
    select: { id: true, contentType: true, sourceId: true, sourceDocumentId: true, slug: true, title: true, status: true, sourceUpdatedAt: true, updatedAt: true, payload: true },
  });
  return NextResponse.json({ data: entries });
}

export async function PATCH(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "courses.update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json() as { id?: string; title?: string; slug?: string | null; status?: string; payload?: unknown };
  if (!body.id || !body.title?.trim() || !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) return NextResponse.json({ error: "Invalid content entry" }, { status: 400 });
  const status = body.status === "PUBLISHED" || body.status === "ARCHIVED" ? body.status : "DRAFT";
  const existing = await prisma.cmsEntry.findUnique({ where: { id: body.id }, select: { contentType: true, payload: true } });
  if (!existing) return NextResponse.json({ error: "Content entry not found." }, { status: 404 });
  const payload = body.payload as Record<string, unknown>;
  let canonicalPayload = payload;
  let entryTitle = body.title.trim();
  let entrySlug = body.slug?.trim() || null;

  if (existing.contentType === "site-stat" && status === "PUBLISHED") {
    if (typeof payload.value !== "number" || !Number.isFinite(payload.value) || payload.value < 0 || typeof payload.label !== "string" || !payload.label.trim()) {
      return NextResponse.json({ error: "A site stat needs a non-negative numeric value and a label before publishing." }, { status: 400 });
    }
    if (payload.suffix !== undefined && typeof payload.suffix !== "string") {
      return NextResponse.json({ error: "The site stat suffix must be text." }, { status: 400 });
    }
  }

  if (existing.contentType === "driving-change-topic" && status === "PUBLISHED") {
    const topicId = payload.topicId;
    if (typeof topicId !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topicId)) {
      return NextResponse.json({ error: "Use a lowercase topic ID with words separated by hyphens." }, { status: 400 });
    }
    if (!isDrivingChangeSection(payload.sectionKey) || typeof payload.label !== "string" || !payload.label.trim() || typeof payload.subtitle !== "string" || !payload.subtitle.trim() || typeof payload.sortOrder !== "number" || !Number.isFinite(payload.sortOrder) || payload.sortOrder < 0) {
      return NextResponse.json({ error: "A published topic needs a section, label, subtitle, and non-negative order." }, { status: 400 });
    }

    const publishedTopics = await prisma.cmsEntry.findMany({
      where: { contentType: "driving-change-topic", status: "PUBLISHED", id: { not: body.id } },
      select: { payload: true },
    });
    if (publishedTopics.some((item) => isRecord(item.payload) && item.payload.topicId === topicId)) {
      return NextResponse.json({ error: "A published topic already uses this topic ID." }, { status: 409 });
    }
    const previousTopicId = isRecord(existing.payload) ? existing.payload.topicId : null;
    if (typeof previousTopicId === "string" && previousTopicId !== topicId) {
      const stories = await prisma.cmsEntry.findMany({
        where: { contentType: "driving-change-story" },
        select: { payload: true },
      });
      if (stories.some((item) => isRecord(item.payload) && item.payload.category === previousTopicId)) {
        return NextResponse.json({ error: "This topic ID is assigned to stories. Create a new topic and reassign those stories before changing the ID." }, { status: 409 });
      }
    }
    entryTitle = payload.label.trim();
  }

  if (existing.contentType === "driving-change-story" && status === "PUBLISHED") {
    if (
      typeof payload.title !== "string" || !payload.title.trim() ||
      typeof payload.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payload.slug) ||
      !isDrivingChangeSection(payload.sectionKey) || typeof payload.category !== "string" || !payload.category.trim() ||
      !isDateOnly(payload.publishedDate) || typeof payload.excerpt !== "string" || !payload.excerpt.trim()
    ) {
      return NextResponse.json({ error: "A published story needs a title, URL slug, valid section and date, topic, and excerpt." }, { status: 400 });
    }
    const paragraphs = Array.isArray(payload.body)
      ? payload.body.filter((block) => isRecord(block) && block.type === "paragraph")
      : [];
    const hasBody = paragraphs.some((block) => {
      const children = (block as Record<string, unknown>).children;
      return Array.isArray(children) && children.some((child) => isRecord(child) && child.type === "text" && typeof child.text === "string" && child.text.trim());
    });
    if (!hasBody) return NextResponse.json({ error: "Add at least one paragraph to the story body before publishing." }, { status: 400 });

    const publishedTopics = await prisma.cmsEntry.findMany({
      where: { contentType: "driving-change-topic", status: "PUBLISHED" },
      select: { payload: true },
    });
    const linkedTopic = publishedTopics.find((item) =>
      isRecord(item.payload) && item.payload.topicId === payload.category && item.payload.sectionKey === payload.sectionKey
    );
    if (!linkedTopic || !isRecord(linkedTopic.payload)) {
      return NextResponse.json({ error: "Select a published topic from the same section as this story." }, { status: 400 });
    }

    canonicalPayload = { ...payload, categoryLabel: String(linkedTopic.payload.label ?? "") };
    entryTitle = payload.title.trim();
    entrySlug = payload.slug;
  }

  if (existing.contentType === "san-hub-hero-slide" && status === "PUBLISHED") {
    const rawImage = payload.image;
    const imageUrl = typeof rawImage === "string"
      ? rawImage.trim()
      : isRecord(rawImage) && typeof rawImage.url === "string"
        ? rawImage.url.trim()
        : "";
    const href = typeof payload.href === "string" ? payload.href.trim() : "";
    const safeHref = (href.startsWith("/") && !href.startsWith("//")) || /^https:\/\//i.test(href);
    if (
      !entryTitle.trim() ||
      typeof payload.title !== "string" || !payload.title.trim() ||
      typeof payload.eyebrow !== "string" || !payload.eyebrow.trim() ||
      typeof payload.description !== "string" || !payload.description.trim() ||
      typeof payload.cta !== "string" || !payload.cta.trim() ||
      !safeHref ||
      !imageUrl ||
      typeof payload.sortOrder !== "number" || !Number.isInteger(payload.sortOrder) || payload.sortOrder < 0
    ) {
      return NextResponse.json({ error: "A published SAN HUB hero slide needs a headline, eyebrow, description, button label, safe link, image, and whole-number order." }, { status: 400 });
    }
    canonicalPayload = { ...payload, title: payload.title.trim(), image: imageUrl };
  }

  if (existing.contentType === "driving-change-topic" && typeof payload.label === "string" && payload.label.trim()) {
    entryTitle = payload.label.trim();
  }
  if (existing.contentType === "driving-change-story" && typeof payload.title === "string" && payload.title.trim()) {
    entryTitle = payload.title.trim();
    if (typeof payload.slug === "string" && payload.slug.trim()) entrySlug = payload.slug.trim();
  }

  const entry = await prisma.cmsEntry.update({ where: { id: body.id }, data: { title: entryTitle, slug: entrySlug, status, payload: canonicalPayload as never, publishedAt: status === "PUBLISHED" ? new Date() : null } });
  const { recordAuditLog } = await import("@/lib/services/audit-service");
  await recordAuditLog({ actorId: actor.id, action: `cms_entry.${status.toLowerCase()}`, entityType: "CmsEntry", entityId: entry.id, metadata: { contentType: entry.contentType, title: entry.title } });
  return NextResponse.json({ data: entry });
}

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "courses.create")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json() as { contentType?: string; title?: string; slug?: string | null; payload?: unknown };
  if (!body.contentType || !body.title?.trim() || !body.payload || typeof body.payload !== "object" || Array.isArray(body.payload)) return NextResponse.json({ error: "Invalid content entry" }, { status: 400 });
  const sourceDocumentId = `platform-${body.contentType}-${crypto.randomUUID()}`;
  const entry = await prisma.cmsEntry.create({ data: { contentType: body.contentType, sourceDocumentId, title: body.title.trim(), slug: body.slug?.trim() || null, status: "DRAFT", payload: body.payload as never } });
  const { recordAuditLog } = await import("@/lib/services/audit-service");
  await recordAuditLog({ actorId: actor.id, action: "cms_entry.created", entityType: "CmsEntry", entityId: entry.id, metadata: { contentType: entry.contentType, title: entry.title } });
  return NextResponse.json({ data: entry }, { status: 201 });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!hasPermission(actor, "courses.update")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Entry id is required" }, { status: 400 });
  await prisma.cmsEntry.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
