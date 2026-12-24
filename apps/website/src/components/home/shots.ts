import { getProjects } from '../../lib/content';
import type { Project, Screenshot } from '../../lib/content';

/**
 * Real screenshots from the application catalog, picked by project slug and image file name
 * (without extension), for the places where the redesign shows a product screen. Returns
 * undefined when the project or the screenshot is not in the catalog, so the caller can fall
 * back to a drawing instead of showing nothing.
 */
export interface CatalogShot {
  project: Project;
  shot: Screenshot;
}

export async function findShot(slug: string, file: string): Promise<CatalogShot | undefined> {
  const project = (await getProjects()).find((entry) => entry.id === slug);
  const shot = project?.data.screenshots.find((entry) =>
    new RegExp(`(^|/)${file}[.]`).test(entry.src.src),
  );
  return project && shot ? { project, shot } : undefined;
}
