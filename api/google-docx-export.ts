import { createClient } from "@supabase/supabase-js";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "1mb"
    }
  }
};

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const getRequiredEnv = (key: string) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing server environment variable: ${key}`);
  }
  return value;
};

const readRequestBody = (req: any) => {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body || "{}");
    } catch (err) {
      return {};
    }
  }
  return req.body || {};
};

const getBearerToken = (authorization: unknown) => {
  const value = String(authorization || "");
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
};

const extractGoogleDocId = (rawUrl: unknown) => {
  const value = String(rawUrl || "").trim();
  if (!value) return "";

  const directId = value.match(/^[a-zA-Z0-9_-]{20,}$/)?.[0];
  if (directId) return directId;

  try {
    const url = new URL(value);
    if (!/(\.|^)docs\.google\.com$/.test(url.hostname)) return "";
    const match = url.pathname.match(/\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,})/);
    return match?.[1] || "";
  } catch (err) {
    return "";
  }
};

export default async function handler(req: any, res: any) {
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      route: "google-docx-export",
      method: "POST required"
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const accessToken = getBearerToken(req.headers.authorization);
    if (!accessToken) {
      return res.status(401).json({ error: "Bạn cần đăng nhập để nhập đề từ Google Docs." });
    }

    const supabaseUrl = getRequiredEnv("VITE_SUPABASE_URL");
    const supabaseAnonKey = getRequiredEnv("VITE_SUPABASE_ANON_KEY");
    const authedSupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });

    const { data: authData, error: authError } = await authedSupabaseClient.auth.getUser(accessToken);
    if (authError || !authData?.user) {
      return res.status(401).json({ error: "Phiên đăng nhập không hợp lệ." });
    }

    const body = readRequestBody(req);
    const docId = extractGoogleDocId(body.googleDocUrl || body.url || body.docId);
    if (!docId) {
      return res.status(400).json({ error: "Link Google Docs không hợp lệ." });
    }

    const exportUrl = `https://docs.google.com/document/d/${encodeURIComponent(docId)}/export?format=docx`;
    const response = await fetch(exportUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0"
      }
    });

    const contentType = response.headers.get("content-type") || "";
    if (!response.ok) {
      return res.status(400).json({
        error: "Không tải được Google Docs. Hãy kiểm tra quyền chia sẻ của tài liệu."
      });
    }

    const arrayBuffer = await response.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);
    const looksLikeDocx = bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (!looksLikeDocx || contentType.includes("text/html")) {
      return res.status(400).json({
        error: "Google Docs chưa được chia sẻ công khai hoặc không xuất được file .docx."
      });
    }

    res.setHeader("Content-Type", DOCX_MIME);
    res.setHeader("Content-Disposition", `attachment; filename="google-doc-${docId.slice(0, 8)}.docx"`);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(bytes);
  } catch (err: any) {
    console.error("[Google Docs Export API Error]", err);
    return res.status(500).json({
      error: err?.message || "Không thể nhập đề từ Google Docs."
    });
  }
}
