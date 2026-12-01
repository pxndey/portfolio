import { serve } from "bun";
import { join } from "node:path";
import {
    SITE_URL,
    agentDocs,
    agentProfile,
    docForRoute,
    docsByPath,
    isAgentRequest,
    llmsFullTxt,
    llmsTxt,
    prefersMarkdown,
    resumeJson,
    searchAgentDocs,
} from "./lib/agent";

const isProd = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) || 3000;
const backendUrl = isProd
    ? (process.env.BACKEND_URL || process.env.PROD_ENV || "http://backend:8080")
    : (process.env.DEV_ENV || "http://localhost:8080");

const AGENT_KINDS = [...new Set(agentDocs.map((doc) => doc.kind))].sort();

function markdownResponse(body: string, req: Request, status = 200) {
    return new Response(req.method === "HEAD" ? null : body, {
        status,
        headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            Link: `<${SITE_URL}/llms.txt>; rel="alternate"; type="text/markdown"`,
            Vary: "Accept, User-Agent",
            "X-Content-Type-Options": "nosniff",
        },
    });
}

function jsonResponse(value: unknown, req: Request, status = 200) {
    return new Response(
        req.method === "HEAD" ? null : `${JSON.stringify(value, null, 2)}\n`,
        {
            status,
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "public, max-age=300",
                "Access-Control-Allow-Origin": "*",
                Vary: "Accept",
                "X-Content-Type-Options": "nosniff",
            },
        },
    );
}

/**
 * The agent surface: markdown twins, llms.txt, JSON profile, and search.
 * Runs before the SPA fallback so /projects can answer with markdown when the
 * client asks for it, while browsers still get the app.
 */
function handleAgent(req: Request, url: URL): Response | null {
    if (req.method !== "GET" && req.method !== "HEAD") return null;

    const { pathname } = url;

    if (pathname === "/llms.txt") return markdownResponse(llmsTxt, req);
    if (pathname === "/llms-full.txt") return markdownResponse(llmsFullTxt, req);

    if (pathname === "/api/agent") return jsonResponse(agentProfile, req);
    if (pathname === "/api/resume") return jsonResponse(resumeJson, req);

    if (pathname === "/api/agent/search") {
        const query = url.searchParams.get("q")?.trim() ?? "";
        if (!query) {
            return jsonResponse(
                {
                    error: "Missing query parameter `q`.",
                    usage: "/api/agent/search?q=<question>&limit=5&kind=project",
                    kinds: AGENT_KINDS,
                },
                req,
                400,
            );
        }
        return jsonResponse(
            searchAgentDocs(query, {
                kind: url.searchParams.get("kind") ?? undefined,
                limit: Number(url.searchParams.get("limit")) || undefined,
            }),
            req,
        );
    }

    const exact = docsByPath.get(pathname);
    if (exact) return markdownResponse(exact.markdown, req);

    if (url.searchParams.get("format") === "md" || prefersMarkdown(req) || isAgentRequest(req)) {
        const twin = docForRoute(pathname);
        if (twin) return markdownResponse(twin.markdown, req);
    }

    return null;
}

async function handleApi(req: Request, url: URL): Promise<Response | null> {
    const { pathname } = url;

    if (pathname === "/api/hello") {
        return Response.json({
            message: "Hello, world!",
            method: req.method,
        });
    }

    if (pathname.startsWith("/api/hello/")) {
        const name = decodeURIComponent(pathname.slice("/api/hello/".length));
        return Response.json({
            message: `Hello, ${name}!`,
        });
    }

    if (pathname === "/api/audio") {
        return fetch(`${backendUrl}/audio`, req);
    }

    if (pathname === "/api/music") {
        return fetch(`${backendUrl}/music`, req);
    }

    if (pathname === "/api/audio/file") {
        const upstream = await fetch(`${backendUrl}/audio/file${url.search}`);
        return new Response(upstream.body, {
            status: upstream.status,
            headers: {
                "Content-Type": "audio/mpeg",
            },
        });
    }

    if (pathname === "/api/status") {
        const upstream = await fetch(`${backendUrl}/status${url.search}`);
        return new Response(upstream.body, {
            status: upstream.status,
            headers: {
                "Content-Type": "application/json",
            },
        });
    }

    return null;
}

if (isProd) {
    // Serving the prebuilt dist/ is dramatically faster than letting Bun
    // re-bundle src/index.html at startup: the runtime bundle inlines every
    // lazy route (including Recharts) into one ~660 KB file.
    const distRoot = join(import.meta.dir, "..", "dist");
    console.log(`📦 Serving static files from ${distRoot}`);

    const server = serve({
        port,
        async fetch(req) {
            const url = new URL(req.url);
            const agentResponse = handleAgent(req, url);
            if (agentResponse) return agentResponse;
            const apiResponse = await handleApi(req, url);
            if (apiResponse) return apiResponse;
            if (url.pathname.startsWith("/api/")) {
                return new Response("Not Found", { status: 404 });
            }

            if (req.method !== "GET" && req.method !== "HEAD") {
                return new Response("Not Found", { status: 404 });
            }

            let pathname: string;
            try {
                pathname = decodeURIComponent(url.pathname);
            } catch {
                return new Response("Bad Request", { status: 400 });
            }
            if (pathname.includes("..")) {
                return new Response("Not Found", { status: 404 });
            }

            const filePath = join(distRoot, pathname === "/" ? "index.html" : pathname);
            const file = Bun.file(filePath);
            if (await file.exists()) {
                const isHtml = filePath.endsWith(".html");
                return new Response(file, {
                    headers: {
                        "Cache-Control": isHtml
                            ? "no-cache"
                            : "public, max-age=31536000, immutable",
                        ...(isHtml
                            ? { Link: `</llms.txt>; rel="alternate"; type="text/markdown"` }
                            : {}),
                    },
                });
            }

            // SPA fallback for client-side routes. Read it per request so a
            // redeploy (rsync replacing the file) is picked up without restart.
            return new Response(Bun.file(join(distRoot, "index.html")), {
                headers: {
                    "Content-Type": "text/html;charset=utf-8",
                    "Cache-Control": "no-cache",
                    Link: `</llms.txt>; rel="alternate"; type="text/markdown"`,
                },
            });
        },
    });

    console.log(`🚀 Server running at ${server.url} → backend ${backendUrl}`);
} else {
    // Dev keeps Bun's HTML route so HMR and asset watching still work.
    const index = (await import("./index.html")).default;

    // Dev keeps Bun's HTML route so HMR and asset watching still work. The
    // agent documents get explicit routes because Bun needs concrete keys when
    // the wildcard is claimed by the app shell.
    const agentDocRoutes = Object.fromEntries(
        agentDocs.map((doc) => [
            doc.path,
            (req: Request) => markdownResponse(doc.markdown, req),
        ]),
    );

    const server = serve({
        port,
        routes: {
            ...agentDocRoutes,
            "/llms.txt": (req) => markdownResponse(llmsTxt, req),
            "/llms-full.txt": (req) => markdownResponse(llmsFullTxt, req),
            "/api/*": async (req) => {
                const url = new URL(req.url);
                const response = handleAgent(req, url) ?? (await handleApi(req, url));
                return response ?? new Response("Not Found", { status: 404 });
            },
            "/*": index,
        },
        development: true,
    });

    console.log(`🚀 Server running at ${server.url} → backend ${backendUrl}`);
}
