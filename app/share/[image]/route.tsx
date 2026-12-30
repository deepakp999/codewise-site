import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getAllCourseIds, getCourse } from "@/lib/courses";
import { SHARE_SIZE } from "@/lib/share";

// Draws the link-preview pictures once, at build time, as plain .png files in out/share/.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ["home", ...getAllCourseIds()].map((id) => ({ image: `${id}.png` }));
}

// The site's dark-mode colours (app/globals.css)
const BG = "#0B0F1A";
const TEXT = "#E8ECF4";
const MUTED = "#A9B1C7";
const ACCENT = "#6C8EEF";

const font = (weight: 500 | 700) =>
  readFile(join(process.cwd(), "assets/share-fonts", `DMSans-${weight}.woff`));

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ image: string }> }
) {
  const id = (await params).image.replace(/\.png$/, "");
  const course = getCourse(id);
  const [medium, bold] = await Promise.all([font(500), font(700)]);

  return new ImageResponse(
    <Frame>{course ? <CourseWords title={course.title} /> : <HomeWords />}</Frame>,
    {
      ...SHARE_SIZE,
      fonts: [
        { name: "DM Sans", data: medium, weight: 500, style: "normal" },
        { name: "DM Sans", data: bold, weight: 700, style: "normal" },
      ],
    }
  );
}

/** The brackets of the site icon opened wide, with the words inside them like a tag. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        fontFamily: "DM Sans",
        color: TEXT,
        backgroundColor: BG,
        backgroundImage:
          "radial-gradient(circle at 92% 0%, rgba(79,111,217,0.50) 0%, rgba(79,111,217,0) 46%), " +
          "radial-gradient(circle at 0% 100%, rgba(140,100,220,0.38) 0%, rgba(140,100,220,0) 42%), " +
          "radial-gradient(circle at 78% 112%, rgba(60,200,140,0.20) 0%, rgba(60,200,140,0) 36%)",
      }}
    >
      <svg
        width={SHARE_SIZE.width}
        height={SHARE_SIZE.height}
        viewBox="0 0 1200 630"
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <g fill="none" stroke={ACCENT} strokeWidth="24" strokeLinecap="round" strokeLinejoin="round">
          <path d="M164 185 L54 315 L164 445" />
          <path d="M1036 185 L1146 315 L1036 445" />
        </g>
      </svg>
      {children}
    </div>
  );
}

function Wordmark({ size }: { size: number }) {
  return (
    <div style={{ display: "flex", fontSize: size, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
      <span style={{ color: ACCENT }}>Code</span>
      <span>wiseX</span>
    </div>
  );
}

function HomeWords() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <Wordmark size={120} />
      <div style={{ display: "flex", marginTop: 20, fontSize: 58, fontWeight: 500 }}>
        Free technical courses
      </div>
      <div style={{ display: "flex", marginTop: 24, fontSize: 40, fontWeight: 500, color: MUTED }}>
        No paywall. No sign-up.
      </div>
    </div>
  );
}

function CourseWords({ title }: { title: string }) {
  // "ABAP Classic — SAP Programming from Scratch" reads as a title and a second line
  const [name, detail] = title.split(" — ");
  const size = name.length > 30 ? 72 : name.length > 20 ? 86 : 94;

  return (
    <div
      style={{
        width: 800,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <Wordmark size={50} />
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          marginTop: 26,
          fontSize: size,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          lineHeight: 1.1,
          textWrap: "balance",
        }}
      >
        {name}
      </div>
      {detail && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 18, fontSize: 44, fontWeight: 500, lineHeight: 1.25 }}>
          {detail}
        </div>
      )}
      <div style={{ display: "flex", marginTop: 28, fontSize: 40, fontWeight: 500, color: MUTED }}>
        Free course. No sign-up.
      </div>
    </div>
  );
}
