/**
 * MiGo 香蕉派 · Strava OAuth 云同步轻量代理 (Cloudflare Workers)
 * 职责：安全保存 STRAVA_CLIENT_SECRET，完成 OAuth 换票与 Token 自动续期。
 * 隐私：无数据库、不存储用户运动数据，仅做一次性 OAuth 令牌中转。
 */

export interface Env {
  STRAVA_CLIENT_ID: string;
  STRAVA_CLIENT_SECRET: string;
  /** 允许回调的前端来源白名单（逗号分隔），默认允许 GitHub Pages 与本地调试 */
  ALLOWED_ORIGINS?: string;
}

const DEFAULT_ORIGINS = [
  'https://youmimier.github.io',
  'https://sendit.youmimi060917.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function getAllowedOrigins(env: Env): string[] {
  if (!env.ALLOWED_ORIGINS?.trim()) return DEFAULT_ORIGINS;
  return env.ALLOWED_ORIGINS.split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function isAllowedUrl(urlStr: string, allowed: string[]): boolean {
  try {
    const u = new URL(urlStr);
    return allowed.includes(u.origin);
  } catch {
    return false;
  }
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = getAllowedOrigins(env);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] || '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function jsonResp(data: unknown, status: number, request: Request, env: Env): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, env),
    },
  });
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const allowed = getAllowedOrigins(env);

    // 1. 健康检查
    if (url.pathname === '/health' || url.pathname === '/') {
      return jsonResp(
        {
          ok: true,
          service: 'migo-strava-proxy',
          configured: Boolean(env.STRAVA_CLIENT_ID && env.STRAVA_CLIENT_SECRET),
        },
        200,
        request,
        env,
      );
    }

    // 2. 发起 Strava OAuth 授权：GET /oauth/start?redirect=https://youmimier.github.io/sendit/sports
    if (url.pathname === '/oauth/start' && request.method === 'GET') {
      if (!env.STRAVA_CLIENT_ID || !env.STRAVA_CLIENT_SECRET) {
        return jsonResp({ error: 'Worker 尚未配置 STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET' }, 500, request, env);
      }
      const redirectBack = url.searchParams.get('redirect') || 'https://youmimier.github.io/sendit/sports';
      if (!isAllowedUrl(redirectBack, allowed)) {
        return jsonResp({ error: '不允许的回调来源地址' }, 400, request, env);
      }

      const callbackUri = `${url.origin}/oauth/callback`;
      const state = toBase64Url(JSON.stringify({ redirectBack }));
      const authUrl = new URL('https://www.strava.com/oauth/authorize');
      authUrl.searchParams.set('client_id', env.STRAVA_CLIENT_ID);
      authUrl.searchParams.set('redirect_uri', callbackUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('approval_prompt', 'auto');
      authUrl.searchParams.set('scope', 'read,activity:read_all');
      authUrl.searchParams.set('state', state);

      return Response.redirect(authUrl.toString(), 302);
    }

    // 3. Strava OAuth 回调：用 code 换取 access_token & refresh_token，通过 URL Hash 安全回传前端
    if (url.pathname === '/oauth/callback' && request.method === 'GET') {
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');
      const rawState = url.searchParams.get('state') || '';

      let redirectBack = 'https://youmimier.github.io/sendit/sports';
      try {
        const padded = rawState.replace(/-/g, '+').replace(/_/g, '/');
        const parsed = JSON.parse(atob(padded)) as { redirectBack?: string };
        if (parsed.redirectBack && isAllowedUrl(parsed.redirectBack, allowed)) {
          redirectBack = parsed.redirectBack;
        }
      } catch {
        // 使用默认安全回调地址
      }

      if (error || !code) {
        const errPayload = toBase64Url(JSON.stringify({ error: error || 'missing_code' }));
        return Response.redirect(`${redirectBack}#strava_err=${errPayload}`, 302);
      }

      const tokenRes = await fetch('https://www.strava.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: env.STRAVA_CLIENT_ID,
          client_secret: env.STRAVA_CLIENT_SECRET,
          code,
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenRes.ok) {
        const errPayload = toBase64Url(JSON.stringify({ error: `token_exchange_${tokenRes.status}` }));
        return Response.redirect(`${redirectBack}#strava_err=${errPayload}`, 302);
      }

      const tokenJson = (await tokenRes.json()) as {
        access_token: string;
        refresh_token: string;
        expires_at: number;
        athlete?: { id?: number; firstname?: string; lastname?: string; username?: string };
      };

      const athleteName = [tokenJson.athlete?.firstname, tokenJson.athlete?.lastname]
        .filter(Boolean)
        .join(' ')
        .trim() || tokenJson.athlete?.username || 'Strava 运动者';

      const payload = toBase64Url(
        JSON.stringify({
          accessToken: tokenJson.access_token,
          refreshToken: tokenJson.refresh_token,
          expiresAt: tokenJson.expires_at,
          athleteId: tokenJson.athlete?.id,
          athleteName,
          workerUrl: url.origin,
        }),
      );

      return Response.redirect(`${redirectBack}#strava_auth=${payload}`, 302);
    }

    // 4. Token 自动续期：POST /oauth/refresh { refreshToken }
    if (url.pathname === '/oauth/refresh' && request.method === 'POST') {
      if (!env.STRAVA_CLIENT_ID || !env.STRAVA_CLIENT_SECRET) {
        return jsonResp({ error: 'Worker 未配置 Strava 密钥' }, 500, request, env);
      }
      let body: { refreshToken?: string };
      try {
        body = (await request.json()) as { refreshToken?: string };
      } catch {
        return jsonResp({ error: '无效 JSON 请求体' }, 400, request, env);
      }
      if (!body.refreshToken) {
        return jsonResp({ error: '缺少 refreshToken' }, 400, request, env);
      }

      const res = await fetch('https://www.strava.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: env.STRAVA_CLIENT_ID,
          client_secret: env.STRAVA_CLIENT_SECRET,
          grant_type: 'refresh_token',
          refresh_token: body.refreshToken,
        }),
      });

      if (!res.ok) {
        return jsonResp({ error: `Strava 续期失败 (${res.status})` }, res.status, request, env);
      }

      const data = (await res.json()) as {
        access_token: string;
        refresh_token: string;
        expires_at: number;
      };
      return jsonResp(
        {
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          expiresAt: data.expires_at,
        },
        200,
        request,
        env,
      );
    }

    return jsonResp({ error: 'Not Found' }, 404, request, env);
  },
};
