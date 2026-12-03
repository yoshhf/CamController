import crypto from "node:crypto";

/**
 * Minimal HTTP Digest (RFC 7616, MD5 + qop=auth) client for Hikvision ISAPI.
 *
 * Verified on the target device (DS-2DE4225IW-DE, firmware V5.8.0 build 230519):
 * the device answers /ISAPI/* with a Digest challenge for the admin account.
 */

export interface DigestState {
  realm: string;
  nonce: string;
  qop?: string;
  algorithm?: string;
  opaque?: string;
  nc: number;
}

const md5 = (s: string) => crypto.createHash("md5").update(s).digest("hex");

function parseChallenge(header: string): DigestState | null {
  const m = /^Digest\s+(.*)$/is.exec(header.trim());
  if (!m) return null;
  const kv: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)=(?:"([^"]*)"|([^,\s]*))/g;
  let x: RegExpExecArray | null;
  while ((x = re.exec(m[1]))) kv[x[1].toLowerCase()] = x[2] ?? x[3] ?? "";
  if (!kv.realm || !kv.nonce) return null;
  return {
    realm: kv.realm,
    nonce: kv.nonce,
    qop: kv.qop,
    algorithm: kv.algorithm,
    opaque: kv.opaque,
    nc: 0
  };
}

function buildAuthorization(
  method: string,
  uri: string,
  username: string,
  password: string,
  st: DigestState
): string {
  const qop = st.qop && st.qop.split(",").map((q) => q.trim()).includes("auth") ? "auth" : undefined;
  const cnonce = crypto.randomBytes(8).toString("hex");
  const nc = (++st.nc).toString(16).padStart(8, "0");

  const ha1 = md5(`${username}:${st.realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${st.nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${st.nonce}:${ha2}`);

  const parts = [
    `username="${username}"`,
    `realm="${st.realm}"`,
    `nonce="${st.nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`
  ];
  if (st.algorithm) parts.push(`algorithm=${st.algorithm}`);
  if (qop) parts.push(`qop=${qop}`, `nc=${nc}`, `cnonce="${cnonce}"`);
  if (st.opaque) parts.push(`opaque="${st.opaque}"`);
  return `Digest ${parts.join(", ")}`;
}

export interface DigestRequestOptions {
  method?: string;
  body?: string | Uint8Array;
  contentType?: string;
  /** `null` disables the timeout (needed for long-lived MJPEG streams). */
  timeoutMs?: number | null;
  accept?: string;
  signal?: AbortSignal;
}

/**
 * Performs a request against the camera using Digest auth, retrying once on a
 * fresh challenge. Only ever called with server-built URLs.
 */
export class DigestClient {
  private state: DigestState | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly username: string,
    private readonly password: string,
    private readonly timeoutMs = 8000
  ) {}

  private headerFor(method: string, uri: string): string | undefined {
    if (!this.state) return undefined;
    return buildAuthorization(method, uri, this.username, this.password, this.state);
  }

  async fetch(path: string, opts: DigestRequestOptions = {}): Promise<Response> {
    const method = (opts.method ?? "GET").toUpperCase();
    const url = this.baseUrl + path;
    const uri = path;

    const send = async (auth?: string): Promise<Response> => {
      const headers: Record<string, string> = {};
      if (auth) headers.Authorization = auth;
      if (opts.contentType) headers["Content-Type"] = opts.contentType;
      headers.Accept = opts.accept ?? "application/xml, application/json, */*";

      const timeout = opts.timeoutMs === null ? null : opts.timeoutMs ?? this.timeoutMs;
      const signals: AbortSignal[] = [];
      if (opts.signal) signals.push(opts.signal);
      if (timeout !== null) signals.push(AbortSignal.timeout(timeout));

      return fetch(url, {
        method,
        headers,
        body: opts.body as BodyInit | undefined,
        cache: "no-store",
        signal: signals.length === 0 ? undefined : signals.length === 1 ? signals[0] : AbortSignal.any(signals)
      });
    };

    let res = await send(this.headerFor(method, uri));
    if (res.status === 401) {
      const challenge = res.headers.get("www-authenticate");
      const parsed = challenge ? parseChallenge(challenge) : null;
      if (parsed) {
        this.state = parsed;
        res = await send(this.headerFor(method, uri));
      }
    }
    return res;
  }
}
