import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { z } from "zod";
import { ROLES } from "./auth/sessions.js";
import { upsertUser } from "./auth/users.js";
import { pool } from "./db.js";

// Create a login, or reset its password/role. Works against any database, including production:
//   pnpm create-user --email asha@company.com --name "Asha Verma" --role admin
// The password is typed at a hidden prompt, so it never lands in shell history.

const inputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("--email must be a valid email")),
  name: z.string().trim().min(1, "--name is required").max(100),
  role: z.enum(ROLES, "--role must be admin or viewer"),
  password: z.string().min(12, "Password must be at least 12 characters").max(128),
});

async function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  const muted = new Writable({ write: (_chunk, _enc, done) => done() });
  const rl = createInterface({ input: process.stdin, output: muted, terminal: Boolean(process.stdin.isTTY) });
  const answer = await rl.question("");
  rl.close();
  process.stdout.write("\n");
  return answer;
}

async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string" } },
  });
  const password = await askHidden("Password (min 12 characters): ");
  const input = inputSchema.parse({ ...values, password });
  const user = await upsertUser(input);
  console.log(`${user.created ? "Created" : "Updated"} ${user.role} ${user.email}`);
}

main()
  .catch((err) => {
    console.error(err instanceof z.ZodError ? err.issues.map((i) => i.message).join("\n") : err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
