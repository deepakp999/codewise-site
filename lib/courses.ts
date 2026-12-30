import fs from "fs";
import path from "path";

// ───────────────────────────────────────────────────
// Types
// ───────────────────────────────────────────────────

export interface CourseInfo {
  id: string;
  title: string;
  description: string;
  /**
   * "active" is listed everywhere. "unlisted" builds the pages, so they open from a direct link,
   * but keeps them off the home page, the sitemap, site search and search engines.
   */
  status: "active" | "coming-soon" | "unlisted";
  href: string;
  lessonCount: number;
  tags: string[];
}

export interface LessonRef {
  slug: string;
  title: string;
  file: string;
}

export interface Module {
  id: string;
  title: string;
  lessons: LessonRef[];
}

export interface CourseAuthor {
  name: string;
  role?: string;
  /** "Organization" for a team byline such as "Codewise team"; defaults to "Person". */
  type?: "Person" | "Organization";
}

export interface CourseMeta {
  id: string;
  title: string;
  description: string;
  modules: Module[];
  /** Date the whole course last passed docs/QUALITY_CHECKLIST.md, YYYY-MM-DD. */
  lastReviewed?: string;
  /** Optional author shown on every lesson of the course. */
  author?: CourseAuthor;
}

export interface LessonFrontmatter {
  title: string;
  description: string;
  order: number;
  module: string;
  module_title: string;
  tags: string[];
  date?: string;
  /** Overrides the course's lastReviewed for one lesson, YYYY-MM-DD. */
  last_reviewed?: string;
  prev_slug: string | null;
  next_slug: string | null;
  [key: string]: unknown;
}

// ───────────────────────────────────────────────────
// Paths
// ───────────────────────────────────────────────────

const CONTENT_DIR = path.join(process.cwd(), "content");

// ───────────────────────────────────────────────────
// Course Registry
// ───────────────────────────────────────────────────

/**
 * Read the global course catalog from `content/courses.json`.
 */
export function getAllCourses(): CourseInfo[] {
  const filePath = path.join(CONTENT_DIR, "courses.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as CourseInfo[];
}

/**
 * Get a single course by ID.
 */
export function getCourse(courseId: string): CourseInfo | undefined {
  return getAllCourses().find((c) => c.id === courseId);
}

// ───────────────────────────────────────────────────
// Course Metadata (_meta.json)
// ───────────────────────────────────────────────────

/**
 * Read course metadata (modules + lesson ordering) from
 * `content/{courseId}/_meta.json`.
 */
export function getCourseMeta(courseId: string): CourseMeta {
  const filePath = path.join(CONTENT_DIR, courseId, "_meta.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as CourseMeta;
}

// ───────────────────────────────────────────────────
// Lesson File Reading
// ───────────────────────────────────────────────────

/**
 * Get the raw markdown string for a lesson.
 *
 * Finds the file by matching `{slug}` at the end of filenames like
 * `01-what-is-spark.md` → slug "what-is-spark".
 */
export function getLessonMarkdown(
  courseId: string,
  slug: string
): string | null {
  const courseDir = path.join(CONTENT_DIR, courseId);
  const files = fs.readdirSync(courseDir).filter((f) => f.endsWith(".md"));

  for (const file of files) {
    const fileSlug = fileNameToSlug(file);
    if (fileSlug === slug) {
      return fs.readFileSync(path.join(courseDir, file), "utf-8");
    }
  }

  return null;
}

/**
 * Get all lesson slugs for a course (used by generateStaticParams).
 */
export function getAllLessonSlugs(courseId: string): string[] {
  const meta = getCourseMeta(courseId);
  return meta.modules.flatMap((m) => m.lessons.map((l) => l.slug));
}

/**
 * Get all course IDs that have pages to build: listed courses and unlisted ones.
 */
export function getAllCourseIds(): string[] {
  return getAllCourses()
    .filter((c) => c.status === "active" || c.status === "unlisted")
    .map((c) => c.id);
}

/**
 * Find the previous and next lesson slugs for navigation.
 */
export function getLessonNav(
  courseId: string,
  currentSlug: string
): { prev: LessonRef | null; next: LessonRef | null } {
  const meta = getCourseMeta(courseId);
  const allLessons = meta.modules.flatMap((m) => m.lessons);
  const idx = allLessons.findIndex((l) => l.slug === currentSlug);

  return {
    prev: idx > 0 ? allLessons[idx - 1] : null,
    next: idx < allLessons.length - 1 ? allLessons[idx + 1] : null,
  };
}

// ───────────────────────────────────────────────────
// Review dates
// ───────────────────────────────────────────────────

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Accepts only a real YYYY-MM-DD date; anything else returns null. */
export function parseReviewDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) {
    return null;
  }
  return value.trim();
}

/** "2026-12-23" -> "23 December 2026" (no time zone involved). */
export function formatReviewDate(iso: string): string {
  const [y, mo, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[mo - 1]} ${y}`;
}

/** Lesson override first, then the course date, else null. */
export function getLessonReviewDate(
  meta: CourseMeta,
  frontmatter: LessonFrontmatter
): string | null {
  return (
    parseReviewDate(frontmatter.last_reviewed) ??
    parseReviewDate(meta.lastReviewed)
  );
}

// ───────────────────────────────────────────────────
// Utilities
// ───────────────────────────────────────────────────

/**
 * Convert a markdown filename to a URL slug.
 * `01-what-is-spark.md` → `what-is-spark`
 */
function fileNameToSlug(filename: string): string {
  return filename
    .replace(/\.md$/, "") // remove .md
    .replace(/^\d+-/, ""); // strip leading number prefix
}
