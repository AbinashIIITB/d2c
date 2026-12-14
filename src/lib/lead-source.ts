const SOURCE_PREFIX = "Submission page: ";

function isSitePath(path: string): boolean {
  return path.length <= 2048 && /^\/(?!\/)[^\\?#\s]*$/.test(path);
}

export function submissionPath(request: Request, clientPath?: unknown): string | undefined {
  // The form records its current route even when the browser suppresses the referrer.
  if (typeof clientPath === "string" && isSitePath(clientPath)) return clientPath;
  const referer = request.headers.get("referer");
  if (!referer) return;

  try {
    const page = new URL(referer);
    if (!["http:", "https:"].includes(page.protocol) || page.host !== new URL(request.url).host) return;
    return isSitePath(page.pathname) ? page.pathname : undefined;
  } catch {
    return undefined;
  }
}

// Store attribution in the existing message field shared by Supabase and Sheets.
export function addLeadSource(message: string, path?: string): string {
  if (!path) return message;
  return `${SOURCE_PREFIX}${path}\n${message}`;
}

export function readLeadSource(message = ""): { message: string; sourcePath?: string } {
  if (typeof message !== "string") return { message: "" };
  if (!message.startsWith(SOURCE_PREFIX)) return { message };
  const end = message.indexOf("\n");
  const path = message.slice(SOURCE_PREFIX.length, end === -1 ? undefined : end).trimEnd();
  return isSitePath(path)
    ? { sourcePath: path, message: end === -1 ? "" : message.slice(end + 1) }
    : { message };
}
