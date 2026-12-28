import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareTables } from './tables';

const directory = mkdtempSync(join(tmpdir(), 'kanaster-e2e-'));
prepareTables(directory);
process.env.DATA_DIR = directory;
process.env.BOT_DELAY_MS = '250';
process.env.GRACE_MS = '250';
// The built server, exactly as it is deployed.
await import(new URL('../dist/server.mjs', import.meta.url).href);
