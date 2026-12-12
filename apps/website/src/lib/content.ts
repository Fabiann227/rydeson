import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;
export type Service = CollectionEntry<'services'>;

/** Catalog entries in display order: explicit `order` first, then name. */
export async function getProjects(): Promise<Project[]> {
  const projects = await getCollection('projects');
  return projects.sort(
    (a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name),
  );
}

export type Screenshot = Project['data']['screenshots'][number];
export type ShowcaseScreen = Screenshot & Required<Pick<Screenshot, 'label' | 'caption'>>;

/** Screenshots that carry a label and a caption, and so can be put on show. */
export function getShowcaseScreens(project: Project): ShowcaseScreen[] {
  return project.data.screenshots.filter((shot): shot is ShowcaseScreen =>
    Boolean(shot.label && shot.caption),
  );
}

/**
 * The application the home page puts on show: the first featured entry with a verified demo
 * and at least two captioned screenshots. Undefined while the catalog has no such entry.
 */
export async function getShowcaseProject(): Promise<Project | undefined> {
  return (await getProjects()).find(
    (project) =>
      project.data.featured &&
      project.data.demoUrl !== undefined &&
      getShowcaseScreens(project).length >= 2,
  );
}

export async function getServices(): Promise<Service[]> {
  const services = await getCollection('services');
  return services.sort((a, b) => a.data.order - b.data.order);
}
