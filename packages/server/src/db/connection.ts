import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface DatabaseContext {
  db: DatabaseSync;
  dbPath: string;
  close: () => void;
  transaction: <T>(fn: () => T) => T;
}

export function openDatabase(dbPath: string): DatabaseContext {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  let txDepth = 0;

  const transaction = <T>(fn: () => T): T => {
    const isOuter = txDepth === 0;
    const spName = `sp_${txDepth}`;
    txDepth += 1;
    try {
      db.exec(isOuter ? "BEGIN IMMEDIATE;" : `SAVEPOINT ${spName};`);
      const result = fn();
      db.exec(isOuter ? "COMMIT;" : `RELEASE SAVEPOINT ${spName};`);
      return result;
    } catch (error) {
      try {
        db.exec(
          isOuter
            ? "ROLLBACK;"
            : `ROLLBACK TO SAVEPOINT ${spName}; RELEASE SAVEPOINT ${spName};`,
        );
      } catch {
        // Ignore rollback failure if connection is already closed
      }
      throw error;
    } finally {
      txDepth -= 1;
    }
  };

  return {
    db,
    dbPath,
    close: () => db.close(),
    transaction,
  };
}
