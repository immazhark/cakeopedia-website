import { liveHandler, type Env } from './live.ts';
import { serveWithRanges } from './media-range.ts';

// Closed unless every gate and secret in live.ts is present and valid. Request headers can never open it.
const closed = () => Response.json({ error: 'intake_not_enabled' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
export default {
  async fetch(request: Request, env?: Env): Promise<Response> {
    const url = new URL(request.url);
    // Public static video with byte-range support (iOS Safari needs it); independent of every intake and admin gate.
    if ((url.pathname.startsWith('/media/video/') || url.pathname.startsWith('/atelier/video/')) && (request.method === 'GET' || request.method === 'HEAD') && env?.ASSETS) return serveWithRanges(request, env.ASSETS);
    const live = liveHandler(env);
    if (url.pathname === '/health' && request.method === 'GET') {
      return Response.json({ stage: live?.capabilities.intake ? 'live' : 'local-foundation', intakeEnabled: live?.capabilities.intake ?? false, adminEnabled: live?.capabilities.admin ?? false }, { headers: { 'Cache-Control': 'no-store' } });
    }
    return live ? live.fetch(request) : closed();
  },
  async scheduled(_event: unknown, env?: Env): Promise<void> { await liveHandler(env)?.scheduled(); },
};
