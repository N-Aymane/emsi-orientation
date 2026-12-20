import { CircuitSubmission, evaluateCircuit } from '@/lib/games/circuit';
import { body, guard, failure } from '@/lib/http';
export async function POST(req: Request) {
  try {
    await guard(req, 30);
    return Response.json(evaluateCircuit(await body(req, CircuitSubmission, 10000)));
  } catch (error) {
    return failure(error);
  }
}
