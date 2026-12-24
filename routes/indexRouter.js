import { Router } from "express";
import { LIMITS, check, length, when } from "../messages.js";
import { add, all, find } from "../db/queries.js";

const indexRouter = Router();

indexRouter.get("/", async (req, res) => {
  const messages = await all();
  // An empty board has its own "Write the first message", so the header leaves its button out.
  res.render("index", { title: "Mini Messageboard", messages, when, writing: messages.length === 0 });
});

const blank = { user: "", text: "", errors: {} };
const renderForm = (res, values) => res.render("form", { title: "Write a message", ...values, LIMITS, length });

indexRouter.get("/new", (req, res) => renderForm(res, blank));

indexRouter.post("/new", async (req, res) => {
  const { user, text, errors } = check(req.body ?? {});
  if (Object.keys(errors).length > 0) {
    // What was typed comes back, so nothing is lost to a mistake.
    res.status(400);
    renderForm(res, { user, text, errors });
    return;
  }
  await add(user, text);
  // 303 makes the browser follow with a GET, so a reload never posts the message twice.
  res.redirect(303, "/");
});

indexRouter.param("id", (req, res, next, id) => (/^[1-9]\d{0,8}$/.test(id) ? next() : next("route")));

indexRouter.get("/messages/:id", async (req, res, next) => {
  const message = await find(Number(req.params.id));
  if (!message) return next();
  res.render("message", { title: `Message from ${message.user}`, message, when });
});

export default indexRouter;
