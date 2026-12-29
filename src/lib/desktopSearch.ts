import type { CourseEntry } from "../types/course";

export type SearchKind = "all" | "lessons" | "notes" | "materials";
interface SearchCourse {
  root: string;
  name: string;
  available: boolean;
  lessonNames: string[];
  noteNames: string[];
}
export interface StudySearchItem {
  id: string;
  root: string;
  label: string;
  description: string;
  kind: "course" | Exclude<SearchKind, "all">;
  available: boolean;
  entry?: CourseEntry;
}

export function searchStudyLibrary(
  query: string,
  kind: SearchKind,
  source: {
    courses: SearchCourse[];
    entries: CourseEntry[];
    courseRoot: string | null;
  },
): { items: StudySearchItem[]; total: number } {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return { items: [], total: 0 };
  const items: StudySearchItem[] = [];
  const add = (item: StudySearchItem) => {
    if (
      (kind === "all" || item.kind === kind) &&
      `${item.label} ${item.description}`.toLocaleLowerCase().includes(needle)
    )
      items.push(item);
  };
  for (const course of source.courses) {
    add({
      id: course.root,
      root: course.root,
      label: course.name,
      description: course.available ? "Course" : "Course folder unavailable",
      kind: "course",
      available: course.available,
    });
    if (course.root === source.courseRoot) continue;
    for (const [names, itemKind] of [
      [course.lessonNames, "lessons"],
      [course.noteNames, "notes"],
    ] as const) {
      for (const name of names)
        add({
          id: `${course.root}:${itemKind}:${name}`,
          root: course.root,
          label: name,
          description: course.name,
          kind: itemKind,
          available: course.available,
        });
    }
  }
  if (source.courseRoot) {
    const root = source.courseRoot;
    const visit = (entries: CourseEntry[]) => {
      for (const entry of entries) {
        if (entry.kind === "directory") {
          visit(entry.children ?? []);
          continue;
        }
        if (entry.kind === "subtitle") continue;
        const itemKind =
          entry.kind === "video"
            ? "lessons"
            : /\.(?:md|markdown|txt|py)$/i.test(entry.name)
              ? "notes"
              : "materials";
        add({
          id: `${root}:${entry.relativePath}`,
          root,
          label: entry.name,
          description: entry.relativePath,
          kind: itemKind,
          available: true,
          entry,
        });
      }
    };
    visit(source.entries);
  }
  const maxResults = 100;
  return { items: items.slice(0, maxResults), total: items.length };
}
