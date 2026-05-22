import { NextRequest, NextResponse } from "next/server";

const CONTROL_PLANE_BASE_URL =
  process.env.CONTROL_PLANE_BASE_URL ??
  process.env.NEXT_PUBLIC_CONTROL_PLANE_URL ??
  "http://127.0.0.1:8081";

function buildTargetUrl(path: string[], search: string): string {
  const normalized = path.join("/");
  return `${CONTROL_PLANE_BASE_URL}/api/${normalized}${search}`;
}

async function proxyRequest(request: NextRequest, path: string[]): Promise<NextResponse> {
  const targetUrl = buildTargetUrl(path, request.nextUrl.search);
  const headers = new Headers();
  const contentType = request.headers.get("content-type");
  const accept = request.headers.get("accept");
  const cookie = request.headers.get("cookie");

  if (contentType) {
    headers.set("content-type", contentType);
  }
  if (accept) {
    headers.set("accept", accept);
  }
  if (cookie) {
    headers.set("cookie", cookie);
  }

  const isBodyMethod = request.method !== "GET" && request.method !== "HEAD";
  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: isBodyMethod ? await request.text() : undefined,
    cache: "no-store",
    redirect: "manual",
  });

  const responseHeaders = new Headers();
  const upstreamContentType = upstream.headers.get("content-type");
  const upstreamDisposition = upstream.headers.get("content-disposition");
  const upstreamCookie = upstream.headers.get("set-cookie");

  if (upstreamContentType) {
    responseHeaders.set("content-type", upstreamContentType);
  }
  if (upstreamDisposition) {
    responseHeaders.set("content-disposition", upstreamDisposition);
  }
  if (upstreamCookie) {
    responseHeaders.append("set-cookie", upstreamCookie);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}

export async function POST(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}

export async function PUT(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}

export async function PATCH(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}

export async function DELETE(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}

export async function OPTIONS(request: NextRequest, context: { params: { path: string[] } }) {
  return proxyRequest(request, context.params.path);
}
