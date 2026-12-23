/*
  Scanning logic for the admin "Import from Google Drive" page.

  The admin picks a destination (Old or New curriculum, optionally a year and
  semester), then pastes a Drive folder link. Every file is matched to a
  course by the course code in its folder name or its own file name, e.g.
  "SVG 301 - Geodesy" or "SVY412 past questions.pdf". Courses that don't
  exist in the portal yet are planned as new course folders.

  Year and semester come from, in order:
    1. what the admin chose on the page,
    2. folder names such as "300 Level" or "1st Semester",
    3. the course if it already exists in the portal,
    4. the course code itself (SVG 301: Year 3, odd last digit = First Semester).

  Kept free of React and Supabase so it can be tested on its own.
*/

export const OLD_CURRICULUM = "Old Curriculum";
export const NEW_CURRICULUM = "New Curriculum";
export const FIRST_SEMESTER = "First Semester";
export const SECOND_SEMESTER = "Second Semester";

export type CurriculumChoice = typeof OLD_CURRICULUM | typeof NEW_CURRICULUM | "detect";

export type Destination = {
  curriculum: CurriculumChoice;
  year: number | null; // null = work it out
  semester: string | null; // null = work it out
};

export type ExistingCourse = {
  id: string;
  course_code: string;
  course_name: string;
  academic_year: number;
  curriculum: string;
  semester: string;
};

export type DriveItem = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
};

export type PlannedFile = {
  driveId: string;
  name: string;
  mimeType: string;
  size: number;
  drivePath: string; // e.g. "300 LEVEL / 1ST SEMESTER / SVY412 ... / notes.pdf"
  subPath: string; // subfolders inside the course folder, e.g. "GEODESY TEST"
  courseKey: string;
};

export type PlannedCourse = {
  key: string;
  curriculum: string;
  academic_year: number;
  semester: string;
  course_code: string;
  course_name: string;
  existingId?: string;
  /** Year and/or semester were worked out from the course code. */
  guessed?: boolean;
};

export type Skipped = { path: string; reason: string };

export type ScanResult = {
  courses: PlannedCourse[];
  files: PlannedFile[];
  alreadyImported: PlannedFile[];
  skipped: Skipped[];
  foldersSeen: number;
  junkFolders: number;
  otherTypes: number;
};

export const FOLDER = "application/vnd.google-apps.folder";
export const MAX_SIZE = 50 * 1024 * 1024;

// Only real study materials are imported (same types the normal upload form accepts).
const DOC_EXTS = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx"];
const IMAGE_EXTS = ["jpg", "jpeg", "png"];

// Google Docs/Sheets/Slides have no file to download, so they are exported.
export const EXPORTS: Record<string, { mime: string; ext: string }> = {
  "application/vnd.google-apps.document": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.presentation": { mime: "application/pdf", ext: "pdf" },
  "application/vnd.google-apps.spreadsheet": {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
  },
};

const NO_COURSE_REASON =
  "No course code in its folder or file name (e.g. 'SVY 412 - Course Name')";

// ---- Name parsing -----------------------------------------------------------

// Folders that hold saved web pages, code builds, etc. — never study materials.
export function isJunkFolder(name: string) {
  return (
    /_files$/i.test(name) ||
    /^\.(vs|git|vscode)$/i.test(name) ||
    /^(bin|obj|debug|release|node_modules|__macosx)$/i.test(name)
  );
}

export function fileExt(name: string) {
  const m = name.match(/\.([A-Za-z0-9]+)$/);
  return m ? m[1].toLowerCase() : "";
}

function stripExt(name: string) {
  return name.replace(/\.[A-Za-z0-9]{1,5}$/, "");
}

export function folderIdFromLink(link: string) {
  const m =
    link.match(/folders\/([a-zA-Z0-9_-]+)/) || link.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{15,}$/.test(link.trim()) ? link.trim() : null;
}

/** "Old Curriculum", "NEW CURRICULUM (CCMAS)" etc. Used only when the admin picks "Use folder names". */
export function parseCurriculum(name: string) {
  const n = name.toUpperCase();
  if (/(?<![A-Z])OLD(?![A-Z])/.test(n) || n.includes("OLDCURR")) return OLD_CURRICULUM;
  if (/(?<![A-Z])NEW(?![A-Z])/.test(n) || n.includes("NEWCURR") || n.includes("CCMAS")) {
    return NEW_CURRICULUM;
  }
  return null;
}

/** "300 Level", "300L", "Level 300", "Year 3", "3rd year" -> 3 */
export function parseYear(name: string) {
  const n = name.toUpperCase();
  const level =
    n.match(/(?<![0-9])([1-5])00\s*(?:L|LVL|LEVEL)(?![A-Z])/) ||
    n.match(/(?<![A-Z])(?:LEVEL|LVL)\s*[-_:]?\s*([1-5])00(?![0-9])/);
  if (level) return Number(level[1]);
  const year = n.match(/(?<![A-Z])(?:YEAR|YR)\s*[-_:]?\s*([1-5])(?![0-9])/);
  if (year) return Number(year[1]);
  const ordinal = n.match(/(?<![A-Z0-9])(1ST|FIRST|2ND|SECOND|3RD|THIRD|4TH|FOURTH|5TH|FIFTH)[\s_-]*(?:YEAR|YR)(?![A-Z])/);
  if (ordinal) {
    return { "1ST": 1, FIRST: 1, "2ND": 2, SECOND: 2, "3RD": 3, THIRD: 3, "4TH": 4, FOURTH: 4, "5TH": 5, FIFTH: 5 }[
      ordinal[1] as "1ST"
    ];
  }
  return null;
}

/** "1st Semester", "First Sem", "Semester 1", "SEM1", "Harmattan" -> First Semester */
export function parseSemester(name: string) {
  const n = name.toUpperCase();
  if (
    /(?<![0-9A-Z])(?:1ST|FIRST|1)[\s_-]*SEM/.test(n) ||
    /SEM(?:ESTER)?[\s_:-]*(?:1|ONE|I)(?![0-9A-Z])/.test(n) ||
    /(?<![A-Z])HARMATTAN(?![A-Z])/.test(n)
  ) {
    return FIRST_SEMESTER;
  }
  if (
    /(?<![0-9A-Z])(?:2ND|SECOND|2)[\s_-]*SEM/.test(n) ||
    /SEM(?:ESTER)?[\s_:-]*(?:2|TWO|II)(?![0-9A-Z])/.test(n) ||
    /(?<![A-Z])RAIN(?![A-Z]|Y)/.test(n)
  ) {
    return SECOND_SEMESTER;
  }
  return null;
}

// Words that look like a course prefix but aren't ("Page 101", "Room 102", ...).
const NOT_COURSE_PREFIXES = new Set([
  "YEAR", "YR", "LVL", "SEM", "PART", "PT", "PAGE", "PG", "PP", "VOL", "NO", "CH",
  "CHAP", "WEEK", "WK", "UNIT", "ROOM", "RM", "TEST", "EXAM", "QUIZ", "SET", "TYPE",
  "FIG", "TAB", "LEC", "NOTE", "REV", "VER", "IMG", "DSC", "SCAN", "SCN", "DOC",
  "FILE", "COPY", "PIC", "PHOTO", "SLIDE", "PAST", "Q", "QS",
]);

const CODE_RE =
  /(?<![A-Za-z0-9])([A-Za-z]{2,4})[\s_.-]*(\d{3})(?![0-9])(?!\s*(?:L|LVL|LEVEL)(?![A-Za-z]))/gi;

/** Finds a course code like "SVY 412" anywhere in a name. Returns it as "SVY 412" plus the rest of the name. */
export function parseCourseCode(name: string) {
  for (const m of name.matchAll(CODE_RE)) {
    const prefix = m[1].toUpperCase();
    if (NOT_COURSE_PREFIXES.has(prefix)) continue;
    const start = m.index ?? 0;
    const rest = `${name.slice(0, start)} ${name.slice(start + m[0].length)}`
      .replace(/[()[\]{}]/g, " ")
      .replace(/^[\s\-–—:._,]+|[\s\-–—:._,]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return { code: `${prefix} ${m[2]}`, title: rest };
  }
  return null;
}

export function normCode(code: string) {
  return code.replace(/[\s_.-]+/g, "").toUpperCase();
}

function normName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** SVG 301 -> 3 (first digit is the level). */
export function yearFromCode(code: string) {
  const d = code.match(/(\d)\d\d$/);
  const y = d ? Number(d[1]) : 0;
  return y >= 1 && y <= 5 ? y : null;
}

/** SVG 301 -> First Semester, SVG 302 -> Second Semester (odd/even last digit). */
export function semesterFromCode(code: string) {
  const d = code.match(/(\d)$/);
  if (!d) return null;
  return Number(d[1]) % 2 === 1 ? FIRST_SEMESTER : SECOND_SEMESTER;
}

export function titleFromFileName(name: string) {
  return stripExt(name).replace(/[_]+/g, " ").trim() || name;
}

// ---- Scan -------------------------------------------------------------------

type Ctx = {
  path: string[];
  curriculum: string | null; // from folder names
  year: number | null; // from folder names
  semester: string | null; // from folder names
  courseKey: string | null;
  courseDepth: number;
  problem: string | null; // why files under here can't be placed
};

type Resolved = { key: string } | { error: string };

export async function scanDriveFolder(opts: {
  root: DriveItem;
  listChildren: (folderId: string) => Promise<DriveItem[]>;
  existingCourses: ExistingCourse[];
  importedIds: Set<string>;
  destination: Destination;
  includeImages: boolean;
  onFolder?: (count: number, path: string) => void;
}): Promise<ScanResult> {
  const { destination: dest, existingCourses } = opts;
  const allowed = opts.includeImages ? [...DOC_EXTS, ...IMAGE_EXTS] : DOC_EXTS;

  const courseMap = new Map<string, PlannedCourse>();
  const files: PlannedFile[] = [];
  const alreadyImported: PlannedFile[] = [];
  const skipped: Skipped[] = [];
  const seenFolders = new Set<string>();
  const seenFiles = new Set<string>();
  let foldersSeen = 0;
  let junkFolders = 0;
  let otherTypes = 0;

  function curriculumFor(ctx: Ctx) {
    return dest.curriculum === "detect" ? ctx.curriculum : dest.curriculum;
  }

  function resolveCourse(code: string, title: string, ctx: Ctx): Resolved {
    const curriculum = curriculumFor(ctx);
    if (!curriculum) {
      return {
        error:
          "Couldn't tell if it's Old or New curriculum. Choose the curriculum at the top, or put it in a folder named 'Old Curriculum' or 'New Curriculum'.",
      };
    }
    if (dest.curriculum !== "detect" && ctx.curriculum && ctx.curriculum !== dest.curriculum) {
      return {
        error: `It's in a folder marked ${ctx.curriculum}, but you chose ${dest.curriculum}. To import both, choose "Use folder names".`,
      };
    }

    const wantYear = dest.year ?? ctx.year;
    const wantSemester = dest.semester ?? ctx.semester;
    const matches = existingCourses.filter(
      (c) => c.curriculum === curriculum && normCode(c.course_code) === normCode(code)
    );
    // A course that already exists keeps its place, so no duplicate folders are made.
    const existing =
      matches.find(
        (c) =>
          (wantYear == null || c.academic_year === wantYear) &&
          (wantSemester == null || c.semester === wantSemester)
      ) || matches[0];

    let year: number | null;
    let semester: string | null;
    let guessed = false;
    if (existing) {
      year = existing.academic_year;
      semester = existing.semester;
    } else {
      year = wantYear ?? yearFromCode(code);
      semester = wantSemester ?? semesterFromCode(code);
      guessed = wantYear == null || wantSemester == null;
      if (!year || !semester) {
        return { error: `Couldn't tell the year or semester for ${code}. Choose them at the top.` };
      }
    }

    const key = [curriculum, year, semester, normCode(code)].join("|");
    const planned = courseMap.get(key);
    if (!planned) {
      courseMap.set(key, {
        key,
        curriculum,
        academic_year: year,
        semester,
        course_code: existing?.course_code || code,
        course_name: existing?.course_name || title || code,
        existingId: existing?.id,
        guessed,
      });
    } else if (!planned.existingId && planned.course_name === planned.course_code && title) {
      planned.course_name = title; // found a better name in another folder
    }
    return { key };
  }

  /** A folder whose name matches an existing course's name, e.g. "Geodesy". */
  function courseByName(name: string, ctx: Ctx) {
    const curriculum = curriculumFor(ctx);
    const n = normName(name);
    if (!curriculum || n.length < 4) return null;
    const hits = existingCourses.filter(
      (c) => c.curriculum === curriculum && normName(c.course_name) === n
    );
    return hits.length === 1 ? { code: hits[0].course_code, title: hits[0].course_name } : null;
  }

  function enterFolder(name: string, ctx: Ctx, path: string[]): Ctx {
    const next: Ctx = { ...ctx, path };
    if (ctx.courseKey) return next; // subfolder inside a course, e.g. "Past questions"

    next.curriculum = ctx.curriculum || parseCurriculum(name);
    next.year = ctx.year ?? parseYear(name);
    next.semester = ctx.semester || parseSemester(name);

    const found = parseCourseCode(name) || courseByName(name, next);
    if (found) {
      const r = resolveCourse(found.code, found.title, next);
      if ("key" in r) {
        next.courseKey = r.key;
        next.courseDepth = path.length;
        next.problem = null;
      } else {
        next.problem = r.error;
      }
    }
    return next;
  }

  async function walk(folderId: string, ctx: Ctx) {
    if (seenFolders.has(folderId)) return; // folder shortcuts can loop
    seenFolders.add(folderId);
    foldersSeen++;
    opts.onFolder?.(foldersSeen, ctx.path.join(" / "));

    const children = await opts.listChildren(folderId);
    for (const item of children) {
      const path = [...ctx.path, item.name];
      const drivePath = path.join(" / ");

      if (item.mimeType === FOLDER) {
        if (isJunkFolder(item.name)) {
          junkFolders++;
          continue;
        }
        await walk(item.id, enterFolder(item.name, ctx, path));
        continue;
      }

      // A file
      if (seenFiles.has(item.id)) continue;
      seenFiles.add(item.id);

      if (!EXPORTS[item.mimeType] && !allowed.includes(fileExt(item.name))) {
        otherTypes++;
        continue;
      }
      const size = Number(item.size || 0);
      if (size > MAX_SIZE) {
        skipped.push({ path: drivePath, reason: "Larger than 50MB" });
        continue;
      }

      let courseKey = ctx.courseKey;
      let courseDepth = ctx.courseDepth;
      let problem = ctx.problem;
      if (!courseKey) {
        // Not in a course folder: try the file's own name, e.g. "SVY 412 past questions.pdf"
        const found = parseCourseCode(stripExt(item.name));
        if (found) {
          const r = resolveCourse(found.code, "", ctx);
          if ("key" in r) {
            courseKey = r.key;
            courseDepth = path.length - 1;
          } else {
            problem = r.error;
          }
        }
      }
      if (!courseKey) {
        skipped.push({ path: drivePath, reason: problem || NO_COURSE_REASON });
        continue;
      }

      const pf: PlannedFile = {
        driveId: item.id,
        name: item.name,
        mimeType: item.mimeType,
        size,
        drivePath,
        subPath: path.slice(courseDepth, -1).join(" / "),
        courseKey,
      };
      if (opts.importedIds.has(item.id)) alreadyImported.push(pf);
      else files.push(pf);
    }
  }

  const start: Ctx = {
    path: [],
    curriculum: null,
    year: null,
    semester: null,
    courseKey: null,
    courseDepth: 0,
    problem: null,
  };
  // The linked folder's own name counts too, e.g. a link straight to "SVY412 - Geodesy" or "300 Level".
  await walk(opts.root.id, enterFolder(opts.root.name, start, []));

  // Only keep course folders that actually receive files (no empty folders).
  const used = new Set([...files, ...alreadyImported].map((f) => f.courseKey));
  const courses = [...courseMap.values()]
    .filter((c) => used.has(c.key))
    .sort((a, b) => a.key.localeCompare(b.key));

  return { courses, files, alreadyImported, skipped, foldersSeen, junkFolders, otherTypes };
}
