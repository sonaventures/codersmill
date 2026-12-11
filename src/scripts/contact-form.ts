// The email forms marked data-contact-form (the front page's hero and
// Contact Us): send to /api/contact without leaving the page, and show the
// answer in the form's [data-contact-status]. Without JavaScript the form
// still posts, and /api/contact sends the browser back to the form.
for (const form of document.querySelectorAll<HTMLFormElement>(
  "form[data-contact-form]",
)) {
  const status = form.querySelector<HTMLElement>("[data-contact-status]");
  const submit = form.querySelector<HTMLInputElement | HTMLButtonElement>(
    '[type="submit"]',
  );
  const show = (message: string) => {
    if (status) status.textContent = message;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit?.disabled) return;
    if (submit) submit.disabled = true;
    show("Sending…");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
      });
      const result = (await response.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
      } | null;
      show(
        result?.message ??
          (response.ok ? "Thanks!" : "Something went wrong. Please try again."),
      );
      if (response.ok && result?.ok) form.reset();
    } catch {
      show("Couldn't reach the server. Check your connection and try again.");
    } finally {
      if (submit) submit.disabled = false;
    }
  });
}
