import { GetCommand, ScanCommand, type ScanCommandOutput } from "@aws-sdk/lib-dynamodb";
import { projects as fallback, publishedWorks } from "../data/projects";
import type { Project } from "../types/project";
import { db, projectTable } from "./db";
import { isOrbisult, publicProjectList, toPublicProject, tsudowaPublic } from "./project-public";
import orbisult from "../data/orbisult.json";
import universityWorkLinks from "../data/university-work-links.json";
import { currentRestaurantPublication } from "./restaurant-publication";

const workLinks: Readonly<Partial<Record<string, Pick<Project, "githubUrl" | "screenshotUrls">>>> = universityWorkLinks;
const retiredSlugs = new Set(["travel-guide-prototype"]);

function currentPublication(project: Project): Project {
  if (isOrbisult(project)) return { ...orbisult, order: project.order ?? orbisult.order };
  const current = currentRestaurantPublication(project);
  if (!Object.hasOwn(workLinks, current.slug)) return current;
  const links = workLinks[current.slug];
  return {
    ...current,
    githubUrl: current.githubUrl || links?.githubUrl,
    screenshotUrls: current.screenshotUrls?.length ? current.screenshotUrls : links?.screenshotUrls,
  };
}

export async function getStoredProjects(fallbackOnError = true): Promise<Project[]> {
  try {
    const items: Project[] = [];
    let cursor: ScanCommandOutput["LastEvaluatedKey"];
    do {
      const result: ScanCommandOutput = await db.send(new ScanCommand({ TableName: projectTable, ExclusiveStartKey: cursor }));
      items.push(...(result.Items ?? []) as Project[]);
      cursor = result.LastEvaluatedKey;
    } while (cursor);
    return items.length || !fallbackOnError ? items : [tsudowaPublic, ...fallback];
  } catch (error) {
    if (!fallbackOnError) throw error;
    console.error("Project store unavailable; using public fallback.");
    return [tsudowaPublic, ...fallback];
  }
}

export async function getPublicProjects() {
  const stored = await getStoredProjects();
  // Only explicitly published works supplement the stored catalog.
  const projects = stored.filter((project) => !retiredSlugs.has(project.slug));
  for (const source of publishedWorks) {
    if (!projects.some((project) => project.slug === source.slug)) projects.push(source);
  }
  return publicProjectList(projects.map(currentPublication));
}

export async function getPublicProject(slug: string): Promise<Project | null> {
  if (retiredSlugs.has(slug)) return null;
  const project = await getStoredProject(slug);
  return project ? toPublicProject(currentPublication(project)) : null;
}

export async function getStoredProject(slug: string): Promise<Project | null> {
  try {
    const result = await db.send(new GetCommand({ TableName: projectTable, Key: { slug } }));
    if (result.Item) return result.Item as Project;
  } catch {
    console.error("Project read unavailable; using public fallback.");
  }
  return [tsudowaPublic, ...fallback].find((project) => project.slug === slug) ?? null;
}
