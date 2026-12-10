/// <reference types="vite/client" />
import handler from 'vinext/server/fetch-handler';
import { authorizeSharedRequest } from './lib/shared-auth.mjs';

export default {
  async fetch(
    request: Request,
    env: Cloudflare.Env & { ASSET_SHARED_PASSWORD?: string; ASSETS?: Fetcher },
    ctx: ExecutionContext,
  ) {
    if (!import.meta.env.DEV) {
      const denied = await authorizeSharedRequest(
        request,
        env.ASSET_SHARED_PASSWORD,
      );
      if (denied) return denied;
    }
    let response: Response | undefined;
    if (env.ASSETS && ['GET', 'HEAD'].includes(request.method)) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) response = asset;
    }
    response ??= await handler.fetch(request, env, ctx);
    response ??= new Response('Not found', { status: 404 });
    const protectedResponse = new Response(response.body, response);
    protectedResponse.headers.set('Cache-Control', 'private, no-store');
    protectedResponse.headers.set('X-Content-Type-Options', 'nosniff');
    return protectedResponse;
  },
};
