// Checks the form before it is sent, with the same rules as the server, so a mistake is shown
// at once and nothing is lost. Without this file the server still checks and says the same.
const form = document.querySelector("form.slip");
// The warning glyph is drawn once by the server, in a template, and copied from there.
const warn = document.getElementById("warn");
const count = (text) => [...text].length;
const clean = (text) => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();

const rules = {
  user: (value, max) => (!value ? "Write your name." : count(value) > max ? `Keep the name under ${max + 1} characters (it has ${count(value)}).` : ""),
  text: (value, max) => (!value ? "Write a message." : count(value) > max ? `Keep it under ${max + 1} characters (it has ${count(value)}).` : ""),
};

const show = (field, message) => {
  const id = `${field.id}-error`;
  let error = document.getElementById(id);
  const hint = document.getElementById(`${field.id}-hint`);
  if (!message) {
    error?.remove();
    field.removeAttribute("aria-invalid");
    if (hint) {
      hint.hidden = false;
      field.setAttribute("aria-describedby", hint.id);
    } else field.removeAttribute("aria-describedby");
    return;
  }
  if (!error) {
    error = document.createElement("p");
    error.className = "error";
    error.id = id;
    field.after(error);
  }
  error.replaceChildren(warn.content.cloneNode(true), message);
  if (hint) hint.hidden = true;
  field.setAttribute("aria-invalid", "true");
  field.setAttribute("aria-describedby", id);
};

if (form) {
  const fields = { user: form.elements.messageUser, text: form.elements.messageText };
  const max = { user: Number(fields.user.maxLength), text: Number(fields.text.maxLength) };

  form.addEventListener("submit", (event) => {
    let first = null;
    for (const [key, field] of Object.entries(fields)) {
      const message = rules[key](clean(field.value), max[key]);
      show(field, message);
      if (message && !first) first = field;
    }
    if (first) {
      event.preventDefault();
      first.focus();
    }
  });

  // The hint under the message counts as you type; an error clears once it is fixed.
  fields.text.addEventListener("input", () => {
    const hint = document.getElementById("text-hint");
    if (hint) hint.textContent = `${count(fields.text.value)} of ${max.text}`;
  });
  for (const [key, field] of Object.entries(fields)) {
    field.addEventListener("input", () => {
      if (field.getAttribute("aria-invalid") === "true" && !rules[key](clean(field.value), max[key])) show(field, "");
    });
  }
}
