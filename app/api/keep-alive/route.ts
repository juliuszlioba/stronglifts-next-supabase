import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Supabase pauses free projects after a week without activity. A Vercel
// schedule (see vercel.json) calls this twice a week so the database always
// sees a query. Row-level security hides every row from this anonymous client,
// but the query still reaches Postgres, and that is all we need.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { error } = await supabase.from("workouts").select("id").limit(1);
  if (error) {
    console.error("keep-alive query failed", error);
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, at: new Date().toISOString() });
}
