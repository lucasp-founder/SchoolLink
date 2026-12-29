// District request: checks the form, then sends it to /api/request (worker/index.js), which emails it to us.
// If sending fails, the reader gets the same message to copy or open in their email app,
// using the address in <html data-contact-email="">.

const KEY = "schoollink-district-request";
const FIELDS = ["district", "name", "email", "role", "openings", "when", "notes"];

const root = document.querySelector(".districts .request");
if (root) setup(root);

function setup(root) {
  const form = root.querySelector(".request-form");
  const result = root.querySelector(".request-result");
  const sent = root.querySelector(".request-sent");
  const send = form.querySelector("[type=submit]");
  const message = root.querySelector(".request-message");
  const where = root.querySelector(".request-where");
  const status = root.querySelector(".request-status");
  const mail = root.querySelector('[data-action="mail"]');
  const field = (name) => form.elements.namedItem(name);

  root.querySelector(".request-nojs").hidden = true;
  form.hidden = false;
  restoreDraft();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = readValues();
    const errors = findErrors(values);
    FIELDS.forEach((name) => showError(name, errors[name]));
    const firstBad = FIELDS.find((name) => errors[name]);
    if (firstBad) field(firstBad).focus();
    else submit(values);
  });

  form.addEventListener("input", () => {
    saveDraft();
    // Once a field is marked wrong, re-check as it is corrected.
    const errors = findErrors(readValues());
    FIELDS.forEach((name) => {
      if (field(name).getAttribute("aria-invalid") === "true") showError(name, errors[name]);
    });
  });

  root.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "copy") copyMessage();
    if (action === "edit") showForm();
    if (action === "reset") {
      clearForm();
      showForm();
    }
  });

  async function submit(values) {
    if (send.disabled) return;
    send.disabled = true;
    send.textContent = "Sending";
    let ok = false;
    try {
      const reply = await fetch("/api/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, website: field("website").value }),
        signal: AbortSignal.timeout?.(15000),
      });
      ok = reply.ok && (await reply.json()).ok === true;
    } catch { /* offline, timed out or not answered: the copy below still works */ }
    send.disabled = false;
    send.textContent = "Send";
    if (!ok) return showResult(values);
    clearForm();
    sent.querySelector(".request-reply").textContent = `We’ll reply to ${values.email}.`;
    form.hidden = true;
    sent.hidden = false;
    sent.querySelector("h3").focus();
  }

  function clearForm() {
    form.reset();
    FIELDS.forEach((name) => showError(name));
    message.textContent = "";
    mail.removeAttribute("href");
    try { sessionStorage.removeItem(KEY); } catch { /* storage is blocked */ }
  }

  function readValues() {
    return Object.fromEntries(FIELDS.map((name) => [name, field(name).value.trim().replace(/\p{Cs}/gu, "\uFFFD")]));
  }

  function showError(name, text) {
    const slot = root.querySelector(`#request-${name}-error`);
    if (!slot) return;
    slot.textContent = text || "";
    slot.hidden = !text;
    if (text) field(name).setAttribute("aria-invalid", "true");
    else field(name).removeAttribute("aria-invalid");
  }

  function showForm() {
    result.hidden = true;
    sent.hidden = true;
    form.hidden = false;
    field("district").focus();
  }

  function showResult(values) {
    const address = (document.documentElement.dataset.contactEmail || "").trim();
    const subject = `Aide opening at ${values.district}`;
    const body = compose(values);
    message.textContent = `Subject: ${subject}\n\n${body}`;
    status.textContent = "";
    mail.hidden = !address;
    if (address) {
      where.textContent = `Your details are still here. Please email them to ${address}.`;
      const to = encodeURIComponent(address).replace("%40", "@");
      const mailBody = encodeURIComponent(body.replace(/\n/g, "\r\n"));
      mail.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${mailBody}`;
      if (mail.href.length > 1900) {
        mail.hidden = true;
        mail.removeAttribute("href");
        where.textContent = `This message is too long for some email apps to open. Copy it and paste it into an email to ${address}.`;
      }
    } else {
      where.textContent = "Our email address will be listed here soon. Copy your message and keep it ready.";
      mail.removeAttribute("href");
    }
    form.hidden = true;
    result.hidden = false;
    result.querySelector("h3").focus();
  }

  async function copyMessage() {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(message.textContent);
      status.textContent = "Copied. You can paste it into an email.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(message);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Your browser blocked copying, so we selected the text. Use your copy shortcut or menu.";
    }
  }

  function saveDraft() {
    const draft = Object.fromEntries(FIELDS.map((name) => [name, field(name).value]));
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* storage is blocked */ }
  }

  function restoreDraft() {
    try {
      const draft = JSON.parse(sessionStorage.getItem(KEY)) || {};
      FIELDS.forEach((name) => {
        if (typeof draft[name] === "string") field(name).value = draft[name];
      });
    } catch { /* storage is blocked or the draft is unreadable */ }
  }
}

function findErrors(v) {
  const errors = {};
  if (!v.district) errors.district = "Enter the name of your district or school.";
  if (!v.name) errors.name = "Enter your name so we know who to reply to.";
  if (!v.email) errors.email = "Enter your work email.";
  else if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v.email)) errors.email = "Check this email. It should look like name@district.org.";
  if (!v.role) errors.role = "Choose the role you need to fill.";
  if (!v.openings) errors.openings = "Enter how many openings you have.";
  else if (!/^\d+$/.test(v.openings) || Number(v.openings) < 1) errors.openings = "Use a whole number, 1 or more.";
  if (v.role === "Other" && !v.notes) errors.notes = "You chose Other. Tell us what the role is.";
  return errors;
}

function compose(v) {
  const lines = [
    "Hello SchoolLink,",
    "",
    "We have an opening we would like help filling.",
    "",
    `District or school: ${v.district}`,
    `Role: ${v.role === "Other" ? "Other (see notes)" : v.role}`,
    `Number of openings: ${Number(v.openings)}`,
  ];
  if (v.when) lines.push(`Needed: ${v.when}`);
  if (v.notes) lines.push("", "Notes:", v.notes);
  lines.push("", "Please tell us the next steps.", "", v.name, v.email);
  return lines.join("\n");
}
