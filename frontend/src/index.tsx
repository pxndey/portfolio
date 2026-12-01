import { serve } from "bun";
import { join } from "node:path";

const isProd = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT) || 3000;
const backendUrl = isProd
    ? (process.env.BACKEND_URL || process.env.PROD_ENV || "http://backend:8080")
    : (process.env.DEV_ENV || "http://localhost:8080");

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
                    },
                });
            }

            // SPA fallback for client-side routes. Read it per request so a
            // redeploy (rsync replacing the file) is picked up without restart.
            return new Response(Bun.file(join(distRoot, "index.html")), {
                headers: {
                    "Content-Type": "text/html;charset=utf-8",
                    "Cache-Control": "no-cache",
                },
            });
        },
    });

    console.log(`🚀 Server running at ${server.url} → backend ${backendUrl}`);
} else {
    // Dev keeps Bun's HTML route so HMR and asset watching still work.
    const index = (await import("./index.html")).default;

    const server = serve({
        port,
        routes: {
            "/api/*": async (req) => {
                const response = await handleApi(req, new URL(req.url));
                return response ?? new Response("Not Found", { status: 404 });
            },
            "/*": index,
        },
        development: true,
    });

    console.log(`🚀 Server running at ${server.url} → backend ${backendUrl}`);
}
