import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import type { UserRole } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const USERS_DB_PATH = path.resolve(__dirname, '..', '.reliefmesh_users_db.json');

interface StoredUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  username?: string;
  phone?: string;
  passwordHash: string;
  createdAt: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

async function main() {
  let name = (process.env.OPERATOR_NAME || '').trim();
  let email = (process.env.OPERATOR_EMAIL || '').trim().toLowerCase();
  let username = (process.env.OPERATOR_USERNAME || '').trim().toLowerCase();
  let password = (process.env.OPERATOR_PASSWORD || '').trim();

  if (!email || !username || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      if (!name) name = (await ask(rl, 'Operator full name [Lead Rescue Operator]: ')) || 'Lead Rescue Operator';
      if (!email) email = (await ask(rl, 'Operator email: ')).toLowerCase();
      if (!username) username = (await ask(rl, 'Operator username: ')).toLowerCase();
      if (!password) password = await ask(rl, 'Operator password (min 8 chars): ');
    } finally {
      rl.close();
    }
  } else if (!name) {
    name = 'Lead Rescue Operator';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Error: Valid email address is required.');
    process.exit(1);
  }
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    console.error('Error: Username must be 3-32 characters (letters, numbers, ., _, -).');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Error: Password must be at least 8 characters.');
    process.exit(1);
  }

  let users: StoredUser[] = [];
  if (fs.existsSync(USERS_DB_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(USERS_DB_PATH, 'utf-8'));
      if (Array.isArray(parsed)) users = parsed as StoredUser[];
    } catch {
      users = [];
    }
  }

  const existingIdx = users.findIndex(
    (u) => u.role === 'operator' && (u.email.toLowerCase() === email || u.username?.toLowerCase() === username)
  );
  const passwordHash = hashPassword(password);
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    users[existingIdx] = { ...users[existingIdx], name, email, username, passwordHash };
  } else {
    users.push({
      id: `op-${crypto.randomUUID().slice(0, 8)}`,
      role: 'operator',
      name,
      email,
      username,
      passwordHash,
      createdAt: now,
    });
  }

  fs.writeFileSync(USERS_DB_PATH, JSON.stringify(users, null, 2), 'utf-8');
  console.log(`Rescue Operator account saved (${username} / ${email}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
