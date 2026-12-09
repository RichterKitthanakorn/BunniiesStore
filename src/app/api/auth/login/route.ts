import { NextRequest, NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createSessionToken,
  getSessionCookieOptions,
  isHttpsRequest,
  recordFailedLogin,
  verifyOwnerCredentials,
} from "@/lib/auth";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") || "local";
}

export async function POST(request: NextRequest) {
  const clientKey = getClientIp(request);
  const rateCheck = checkLoginRateLimit(clientKey);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `ลองเข้าสู่ระบบผิดหลายครั้ง กรุณารออีก ${rateCheck.retryAfterSec} วินาที`,
      },
      { status: 429 }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || !password) {
    return NextResponse.json(
      { error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่าน" },
      { status: 400 }
    );
  }

  if (!verifyOwnerCredentials(username, password)) {
    recordFailedLogin(clientKey);
    return NextResponse.json(
      { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (เฉพาะเจ้าของร้านเท่านั้น)" },
      { status: 401 }
    );
  }

  clearFailedLogins(clientKey);
  const token = createSessionToken(username.trim());
  const response = NextResponse.json({
    ok: true,
    owner: { username: username.trim() },
  });

  const secureCookie = isHttpsRequest(request.headers, request.nextUrl.protocol);
  response.cookies.set({
    ...getSessionCookieOptions(secureCookie),
    value: token,
  });

  return response;
}
