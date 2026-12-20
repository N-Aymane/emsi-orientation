import { TrussSubmission, evaluateTruss } from '@/lib/games/truss';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 60);
    return Response.json(evaluateTruss(await body(req, TrussSubmission, 12000)));
  } catch (error) {
    return failure(error);
  }
}
