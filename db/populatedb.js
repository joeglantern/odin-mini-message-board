#! /usr/bin/env node
// Makes the messages table and adds the lesson's two messages if the board is empty. Safe to run again.
// node db/populatedb.js <connection-url>   (falls back to DATABASE_URL from .env)
import { pathToFileURL } from "node:url";
import pg from "pg";
import { ssl } from "./config.js";
import { SCHEMA, SEED } from "./schema.js";

export async function populate(connectionString) {
  const client = new pg.Client({ connectionString, ssl: ssl() });
  await client.connect();
  try {
    await client.query(SCHEMA + SEED);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const url = process.argv[2] ?? process.env.DATABASE_URL;
  if (!url) {
    console.error("Give the database address: node db/populatedb.js postgresql://user:password@host:5432/db");
    process.exit(2);
  }
  console.log("seeding...");
  await populate(url);
  console.log("done");
}
