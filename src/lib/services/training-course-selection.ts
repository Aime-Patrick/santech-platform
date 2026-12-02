export type CourseOption = { id: string; title: string };

/** Resolves the site's comma-separated course labels without splitting commas inside course titles. */
export function resolveTrainingCourseSelection(value: string | null | undefined, courses: CourseOption[]) {
  let remaining = value?.trim() ?? "";
  if (!remaining) return [];

  const options = [...courses].sort((left, right) => right.title.length - left.title.length);
  const selected: CourseOption[] = [];

  while (remaining) {
    const normalized = remaining.toLocaleLowerCase();
    const match = options.find((course) => {
      if (!normalized.startsWith(course.title.toLocaleLowerCase())) return false;
      const suffix = remaining.slice(course.title.length);
      return suffix.trim().length === 0 || /^\s*[,;]\s*/.test(suffix);
    });

    if (!match || selected.some((course) => course.id === match.id)) return [];
    selected.push(match);

    const suffix = remaining.slice(match.title.length).trimStart();
    if (!suffix) break;
    remaining = suffix.replace(/^[,;]\s*/, "").trim();
  }

  return selected;
}
