import { GameSubmission, evaluateGame } from '@/lib/games/logicflow';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 60);
    return Response.json(evaluateGame(await body(req, GameSubmission, 24000)));
  } catch (error) {
    return failure(error);
  }
}
