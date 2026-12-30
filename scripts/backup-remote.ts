import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const directory = join("supabase", "backups");
const timestamp = new Date().toISOString().replaceAll(":", "-");
const destination = join(directory, `seed-${timestamp}.sql`);
const temporary = `${destination}.partial`;

mkdirSync(directory, { recursive: true, mode: 0o700 });
try {
  execFileSync(
    process.execPath,
    [
      require.resolve("supabase/dist/supabase.js"),
      "db", "dump", "--remote", "--data-only", "--schema", "public",
      "--file", temporary,
    ],
    { stdio: "inherit" },
  );
  if (!statSync(temporary).size) throw new Error("Supabase returned an empty dump");
  renameSync(temporary, destination);
  console.log(`Saved remote data to ${destination}`);
} finally {
  rmSync(temporary, { force: true });
}
