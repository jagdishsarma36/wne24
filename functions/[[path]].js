export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname;

  // Only article URLs ending in .html are handled here.
  // Example: /ai/how-ai-changed-everyday-life-2026-10.html
  const articleMatch = pathname.match(/\/[^/]+-\d+\.html$/i);

  if (!articleMatch) {
    return context.next();
  }

  // Internally serve the shared article template. test
  const templateUrl = new URL("/post.html", url.origin);
  const templateRequest = new Request(templateUrl.toString(), context.request);

  return context.env.ASSETS.fetch(templateRequest);
}
