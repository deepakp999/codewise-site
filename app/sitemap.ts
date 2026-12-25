import type { MetadataRoute } from "next";
import { getAllCourses, getCourseMeta, parseReviewDate } from "@/lib/courses";

export const dynamic = "force-static";

const SITE_URL = "https://codewise.lumivoxx.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  // Home page
  entries.push({
    url: SITE_URL,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 1.0,
  });

  // About page
  entries.push({
    url: `${SITE_URL}/about`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.5,
  });

  // Privacy page
  entries.push({
    url: `${SITE_URL}/privacy`,
    lastModified: new Date(),
    changeFrequency: "yearly",
    priority: 0.3,
  });

  // Terms page
  entries.push({
    url: `${SITE_URL}/terms`,
    lastModified: new Date(),
    changeFrequency: "yearly",
    priority: 0.3,
  });

  // Course pages and lesson pages
  const courses = getAllCourses();
  for (const course of courses) {
    if (course.status !== "active") continue;

    // Course landing page
    entries.push({
      url: `${SITE_URL}/${course.id}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    });

    // Lesson pages: lastModified is the course's review date when it has one
    const meta = getCourseMeta(course.id);
    const reviewed = parseReviewDate(meta.lastReviewed);
    for (const mod of meta.modules) {
      for (const lesson of mod.lessons) {
        entries.push({
          url: `${SITE_URL}/${course.id}/${lesson.slug}`,
          lastModified: reviewed ? new Date(`${reviewed}T00:00:00Z`) : new Date(),
          changeFrequency: "monthly",
          priority: 0.8,
        });
      }
    }
  }

  return entries;
}
