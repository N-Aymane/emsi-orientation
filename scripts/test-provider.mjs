// Local test fixture only. Never imported by the application or deployed.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
let latest = {};
const mock = createServer(async (req, res) => {
  if (req.url === '/inspect') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(latest));
    return;
  }
  let raw = '';
  for await (const part of req) raw += part;
  latest = JSON.parse(raw);
  const text = latest.messages?.at(-1)?.content ?? '';
  if (text.includes('test-provider-failure')) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Test fixture unavailable' } }));
    return;
  }
  const answer = 'Test fixture: soil and foundations [GC].';
  if (!latest.stream) {
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        id: 'test',
        object: 'chat.completion',
        created: 1,
        model: 'test-model',
        choices: [
          { index: 0, message: { role: 'assistant', content: answer }, finish_reason: 'stop' },
        ],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }),
    );
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  const chunk = (delta, finish_reason = null) =>
    res.write(
      `data: ${JSON.stringify({ id: 'test', object: 'chat.completion.chunk', created: 1, model: 'test-model', choices: [{ index: 0, delta, finish_reason }] })}\n\n`,
    );
  chunk({ role: 'assistant', content: '' });
  if (text.includes('test-interruption')) {
    chunk({ content: 'Incomplete test output' });
    setTimeout(() => res.destroy(), 50);
    return;
  }
  chunk({ content: answer.slice(0, 20) });
  chunk({ content: answer.slice(20) });
  chunk({}, 'stop');
  res.end('data: [DONE]\n\n');
});
mock.listen(4011, '127.0.0.1');
const app = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'dev', '--webpack', '--port', '3002'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_DIST_DIR: '.next-test-provider',
      APP_URL: 'http://localhost:3002',
      AI_PROVIDER: 'compatible',
      AI_MODEL: 'test-model',
      AI_API_KEY: 'test-only-secret',
      AI_BASE_URL: 'http://127.0.0.1:4011/v1',
    },
  },
);
function cleanup() {
  app.kill();
  mock.close();
}
process.on('SIGTERM', () => {
  cleanup();
  process.exit();
});
process.on('SIGINT', () => {
  cleanup();
  process.exit();
});
app.on('exit', (code) => {
  mock.close();
  process.exit(code ?? 0);
});
