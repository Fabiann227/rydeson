import { site } from '../../config/site';
import type { Project } from '../../lib/content';
import type { StatusKey } from '../../data/catalog';

/** Statuses of an application that exists: something has been built and can be shown. */
const builtStatuses: StatusKey[] = ['in-development', 'demo-available', 'live'];

/**
 * True for the entry that describes this website: its demo address is the site's own domain.
 * That entry has nothing to show as a screenshot — the visitor is already looking at it.
 */
export function isThisSite(project: Project): boolean {
  const { demoUrl } = project.data;
  return demoUrl !== undefined && new URL(demoUrl).hostname === site.productionHost;
}

/**
 * The applications the catalog's browser puts on show: every built entry, those with real
 * screenshots first and, among them, featured ones first. Ties keep the catalog order.
 */
export function builtProjects(projects: Project[]): Project[] {
  return projects
    .filter((project) => builtStatuses.includes(project.data.status))
    .sort(
      (a, b) =>
        Number(b.data.screenshots.length > 0) - Number(a.data.screenshots.length > 0) ||
        Number(b.data.featured) - Number(a.data.featured),
    );
}
