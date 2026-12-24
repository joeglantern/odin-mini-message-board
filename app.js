import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import indexRouter from "./routes/indexRouter.js";

const here = path.dirname(fileURLToPath(import.meta.url));

export const app = express();
app.disable("x-powered-by");
app.set("views", path.join(here, "views"));
app.set("view engine", "ejs");
app.set("strict routing", true);

app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; img-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });
  next();
});

app.use(express.static(path.join(here, "public"), { index: false, redirect: false }));
// A message is at most 540 characters, so 8 kB covers it with room; anything bigger is refused.
app.use(express.urlencoded({ extended: false, limit: "8kb" }));

app.use("/", indexRouter);

const readable = (raw) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};
app.use((req, res) => res.status(404).render("missing", { title: "No message here", path: readable(req.path) }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  const text = status === 413 ? "That message is too long to send." : status === 500 ? "Something broke on our side." : "That request could not be read.";
  res.status(status).type("text/plain").send(text);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const PORT = Number(process.env.PORT ?? 3000);
  // Only this computer can reach it by default. A host such as Render needs HOST=0.0.0.0.
  const HOST = process.env.HOST ?? "127.0.0.1";
  app.listen(PORT, HOST, (error) => {
    if (error) throw error;
    console.log(`http://localhost:${PORT}`);
  });
}
