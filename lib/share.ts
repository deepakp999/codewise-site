import type { Metadata } from "next";

/**
 * Link previews: what WhatsApp, LinkedIn, X and Facebook show when a page is shared.
 *
 * The pictures are drawn at build time by `app/share/[image]/route.tsx`: one for the
 * site (`/share/home.png`) and one for every active course in `content/courses.json`
 * (`/share/<course id>.png`). A new course gets its picture without any extra work.
 */

export const SHARE_SIZE = { width: 1200, height: 630 };

/**
 * Raise this when the design or the words of the pictures change. Apps remember a
 * picture by its address, so a new number is what makes them fetch the new one.
 */
const SHARE_VERSION = 1;

/** Open Graph and X tags for one page. Next.js turns the paths into full https addresses. */
export function shareMeta(page: {
  title: string;
  description: string;
  path: string;
  type: "website" | "article";
  /** Course whose picture to show; leave out for the site's own picture. */
  courseId?: string;
  alt: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  const image = {
    url: `/share/${page.courseId ?? "home"}.png?v=${SHARE_VERSION}`,
    ...SHARE_SIZE,
    type: "image/png",
    alt: page.alt,
  };

  return {
    openGraph: {
      type: page.type,
      siteName: "CodewiseX",
      locale: "en_US",
      url: page.path,
      title: page.title,
      description: page.description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
