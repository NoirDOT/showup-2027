import { getSessionUser } from "@/lib/auth";
import { getDashboard } from "@/lib/dashboard";
import { resolveClientDate } from "@/lib/date";
import { fail } from "@/lib/http";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return fail("Not signed in.", 401);

  const url = new URL(request.url);
  const date = resolveClientDate(url.searchParams.get("date"));
  return Response.json(await getDashboard(user, date));
}
