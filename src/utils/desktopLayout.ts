const DESKTOP_MODAL_ROUTES = new Set(['/compose', '/article/new', '/profile/edit', '/fan-clubs/new']);

/** Keep the persistent desktop rail out of full-screen editing flows. */
export function isDesktopModalRoute(pathname: string): boolean {
  return DESKTOP_MODAL_ROUTES.has(pathname);
}
