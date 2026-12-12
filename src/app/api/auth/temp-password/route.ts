// 앱(안드로이드)용 비밀번호 찾기 — 임시 비밀번호 메일 (웹과 같은 actions/emailAuth.sendTempPassword)
import { NextRequest, NextResponse } from "next/server";
import { sendTempPassword } from "@/app/actions/emailAuth";

export async function POST(req: NextRequest) {
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch {}
  return NextResponse.json(await sendTempPassword(String(b.email || "")));
}
