import { FactorySubmission, evaluateFactory } from '@/lib/games/factory';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 30);
    return Response.json(evaluateFactory(await body(req, FactorySubmission, 8000)));
  } catch (error) {
    return failure(error);
  }
}
