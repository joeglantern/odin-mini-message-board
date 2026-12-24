// The rules for a message. Where messages are kept is db/queries.js.
// The board keeps the newest 200, so a free database never fills up.
export const LIMITS = { user: 40, text: 500, kept: 200 };

// Counts what a person sees as characters, so an emoji is one, not two.
export const length = (text) => [...text].length;

// Trims the ends, turns Windows line breaks into one kind, and refuses control characters
// other than line breaks and tabs, which would only hide things in the page.
export const clean = (value) =>
  typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim() : "";

export const check = ({ messageUser, messageText }) => {
  const user = clean(messageUser).replace(/\s+/g, " ");
  const text = clean(messageText);
  const errors = {};
  if (!user) errors.user = "Write your name.";
  else if (length(user) > LIMITS.user) errors.user = `Keep the name under ${LIMITS.user + 1} characters (it has ${length(user)}).`;
  if (!text) errors.text = "Write a message.";
  else if (length(text) > LIMITS.text) errors.text = `Keep it under ${LIMITS.text + 1} characters (it has ${length(text)}).`;
  return { user, text, errors };
};

const shown = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Africa/Nairobi",
});
export const when = (date) => shown.format(date);
