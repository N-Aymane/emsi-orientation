import { z } from 'zod';
import { Conversation } from '@/lib/contracts';
import { authenticatedDb } from '@/lib/supabase-server';
import { body, guard, failure, HttpError } from '@/lib/http';
export async function GET(req: Request) {
  try {
    await guard(req);
    const { db, user } = await authenticatedDb();
    const id = new URL(req.url).searchParams.get('id');
    if (id && !z.string().uuid().safeParse(id).success) throw new HttpError(400, 'INVALID_ID');
    let query = db
      .from('conversations')
      .select(id ? 'id,data,updated_at' : 'id,title,updated_at')
      .eq('user_id', user.id);
    if (id) query = query.eq('id', id);
    const { data, error } = await query.order('updated_at', { ascending: false }).limit(30);
    if (error) throw error;
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    await guard(req);
    const { db, user } = await authenticatedDb();
    const data = await body(req, Conversation, 800000);
    const { error } = await db
      .from('conversations')
      .upsert(
        {
          id: data.id,
          user_id: user.id,
          title: data.profile.interests.slice(0, 80) || 'Orientation EMSI',
          data,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      );
    if (error) throw error;
    return Response.json({ id: data.id }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}
export async function DELETE(req: Request) {
  try {
    await guard(req);
    const { db, user } = await authenticatedDb();
    const { id } = await body(req, z.object({ id: z.string().uuid() }));
    const { error } = await db.from('conversations').delete().eq('id', id).eq('user_id', user.id);
    if (error) throw error;
    return Response.json({ deleted: true });
  } catch (e) {
    return failure(e);
  }
}
