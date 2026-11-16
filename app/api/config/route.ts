export async function GET() {
  return Response.json(
    {
      ai: Boolean(process.env.AI_MODEL && process.env.AI_API_KEY),
      auth: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      ),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
