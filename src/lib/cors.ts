/** Headers for the bot endpoints: the storefront on another host calls them from the browser. */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
} as const;

export const corsJson = (data: unknown, status = 200) => Response.json(data, { status, headers: CORS_HEADERS });
export const corsPreflight = () => new Response(null, { status: 204, headers: CORS_HEADERS });
