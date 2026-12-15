import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

dotenv.config({ path: envPath });

// dotenv treats an unquoted '#' as a comment start; preserve unquoted DB_PASSWORD values containing '#'
if (!process.env.DB_PASSWORD && fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const dbPassLine = lines.find((line) => /^\s*DB_PASSWORD\s*=/.test(line));
  if (dbPassLine) {
    const rawValue = dbPassLine.slice(dbPassLine.indexOf('=') + 1).trim();
    if (rawValue && !rawValue.startsWith('"') && !rawValue.startsWith("'")) {
      process.env.DB_PASSWORD = rawValue;
    }
  }
}
