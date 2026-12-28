import { connection } from "next/server";
import { NextResponse } from "next/server";
import { getVapidKeys } from "@/lib/push";

export async function GET() {
  await connection();
  const keys = await getVapidKeys();
  return NextResponse.json({ publicKey: keys.publicKey });
}
