import { prisma } from "@/lib/db/prisma";
import { parseCatalogPresentation } from "@/lib/content/catalog-schemas";

export type CatalogQuery = {
  category?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export async function listPublishedCatalogItems(query: CatalogQuery = {}) {
  const page = Math.max(query.page ?? 1, 1);
  const pageSize = Math.min(Math.max(query.pageSize ?? 24, 1), 100);
  const skip = (page - 1) * pageSize;
  const search = query.search?.trim();
  const where = {
    status: "PUBLISHED" as const,
    ...(query.category ? { category: query.category } : {}),
    ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.catalogItem.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        description: true,
        provider: true,
        format: true,
        level: true,
        badge: true,
        subtitle: true,
        instructorLabel: true,
        durationLabel: true,
        durationMin: true,
        durationMax: true,
        durationUnit: true,
        rating: true,
        reviewCountLabel: true,
        sortOrder: true,
        imageAsset: { select: { url: true, publicId: true, alternativeText: true } },
        courseCategory: { select: { name: true, slug: true } },
        skills: { orderBy: { sortOrder: "asc" }, select: { skill: { select: { name: true } } } },
        tools: { orderBy: { sortOrder: "asc" }, select: { tool: { select: { name: true } } } },
        course: { select: { id: true, slug: true } },
        programCourses: { orderBy: { sortOrder: "asc" }, select: { sortOrder: true, course: { select: { id: true, slug: true, title: true, summary: true, level: true, durationWeeks: true, status: true, catalogItem: { select: { title: true, slug: true, imageAsset: { select: { url: true, alternativeText: true } } } } } } } },
        stats: true,
        learningOutcomes: true,
        details: true,
        courseSeries: true,
        courseTestimonials: true,
      },
    }),
    prisma.catalogItem.count({ where }),
  ]);

  return {
    data: items.map((item) => ({
      ...item,
      rating: item.rating?.toString() ?? null,
      skills: item.skills.map(({ skill }) => skill.name),
      tools: item.tools.map(({ tool }) => tool.name),
      relatedCourses: item.programCourses.map(({ sortOrder, course }) => ({ sortOrder, ...course })),
      presentation: parseCatalogPresentation({
        stats: item.stats,
        learningOutcomes: item.learningOutcomes,
        details: item.details,
        courseSeries: item.courseSeries,
        courseTestimonials: item.courseTestimonials,
      }),
    })),
    meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
  };
}

export async function getPublishedCatalogItem(slug: string) {
  const item = await prisma.catalogItem.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      slug: true,
      category: true,
      description: true,
      provider: true,
      format: true,
      level: true,
      badge: true,
      subtitle: true,
      instructorLabel: true,
      durationLabel: true,
      durationMin: true,
      durationMax: true,
      durationUnit: true,
      rating: true,
      reviewCountLabel: true,
      sortOrder: true,
      imageAsset: { select: { url: true, publicId: true, alternativeText: true } },
      courseCategory: { select: { name: true, slug: true } },
      skills: { orderBy: { sortOrder: "asc" }, select: { skill: { select: { name: true } } } },
      tools: { orderBy: { sortOrder: "asc" }, select: { tool: { select: { name: true } } } },
      course: { select: { id: true, slug: true } },
      programCourses: { orderBy: { sortOrder: "asc" }, select: { sortOrder: true, course: { select: { id: true, slug: true, title: true, summary: true, level: true, durationWeeks: true, status: true, catalogItem: { select: { title: true, slug: true, imageAsset: { select: { url: true, alternativeText: true } } } } } } } },
      stats: true,
      learningOutcomes: true,
      details: true,
      courseSeries: true,
      courseTestimonials: true,
    },
  });
  if (!item) return null;
  const relatedCourseIds = item.programCourses.map(({ course }) => course.id);
  const publishedCourseReviews = relatedCourseIds.length
    ? await prisma.courseReview.groupBy({
        by: ["courseId"],
        where: { courseId: { in: relatedCourseIds }, status: "PUBLISHED" },
        _avg: { rating: true },
        _count: { _all: true },
      })
    : [];
  const reviewsByCourseId = new Map(
    publishedCourseReviews.map((review) => [review.courseId, review]),
  );
  return {
    ...item,
    rating: item.rating?.toString() ?? null,
    skills: item.skills.map(({ skill }) => skill.name),
    tools: item.tools.map(({ tool }) => tool.name),
      relatedCourses: item.programCourses.map(({ sortOrder, course }) => {
        const reviews = reviewsByCourseId.get(course.id);
        return {
          sortOrder,
          ...course,
          rating: reviews?._avg.rating?.toFixed(1) ?? null,
          reviewCount: reviews?._count._all ?? 0,
        };
      }),
    presentation: parseCatalogPresentation({
      stats: item.stats,
      learningOutcomes: item.learningOutcomes,
      details: item.details,
      courseSeries: item.courseSeries,
      courseTestimonials: item.courseTestimonials,
    }),
  };
}
