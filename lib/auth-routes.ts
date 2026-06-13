/** 로그인 없이 접근 가능한 경로 */
export function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/login") return true;
  return false;
}

/** 로그인이 필요한 경로 */
export function requiresAuth(pathname: string): boolean {
  return !isPublicPath(pathname);
}
