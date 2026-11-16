import { createHash } from 'node:crypto';
process.loadEnvFile('.env.local');
if (!process.env.RATE_LIMIT_SECRET)
  throw new Error('Set a random RATE_LIMIT_SECRET in .env.local and Vercel first.');
const hash = createHash('sha256').update(process.env.RATE_LIMIT_SECRET).digest('hex');
console.log(
  `insert into private.orientation_limiter_config(singleton,secret_hash) values(true,'${hash}') on conflict(singleton) do update set secret_hash=excluded.secret_hash;`,
);
