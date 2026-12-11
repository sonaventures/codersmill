import type { APIContext } from "astro";
import { env } from "cloudflare:workers";
import { Resend } from "resend";

// The front-page email forms (the hero's and Contact Us) post here. Each
// submission is emailed to CodersMill through Resend, with the visitor's
// address as the reply-to, so a reply goes straight back to them.
//
// Needs the RESEND_API_KEY secret (`npx wrangler secret put RESEND_API_KEY`,
// and in .dev.vars for `npm run dev`). The sender must be on a domain
// verified in Resend (codersmill.com). CONTACT_TO / CONTACT_FROM override
// the addresses below.
export const prerender = false;

const defaultTo = "contactus@codersmill.com";
const defaultFrom = "CodersMill Website <website@codersmill.com>";

// Which form sent it, for the subject line.
const sources: Record<string, string> = {
  hero: "Front page: Try for free",
  contact: "Front page: Contact Us",
};

const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

type Vars = {
  RESEND_API_KEY?: string;
  CONTACT_TO?: string;
  CONTACT_FROM?: string;
};

export async function POST({ request, redirect }: APIContext) {
  // The page's script (src/scripts/contact-form.ts) asks for JSON back; a
  // browser without JavaScript is sent back to the form instead.
  const wantsJson = request.headers.get("accept")?.includes("application/json");
  let formId = "contact-form";
  const reply = (ok: boolean, message: string, status = ok ? 200 : 400) => {
    if (wantsJson)
      return new Response(JSON.stringify({ ok, message }), {
        status,
        headers: { "content-type": "application/json" },
      });
    const back = new URL(request.headers.get("referer") ?? "/", request.url);
    back.searchParams.set("contact", ok ? "sent" : "error");
    return redirect(`${back.pathname}${back.search}#${formId}`, 303);
  };

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(false, "Something went wrong. Please try again.");
  }

  const sourceKey = String(form.get("source"));
  if (sourceKey === "hero") formId = "hero-form";
  const source = sources[sourceKey] ?? "Website form";

  // A hidden field people never see; bots fill it in. Pretend it worked.
  if (String(form.get("website") ?? "").trim()) return reply(true, "Thanks!");

  const email = String(form.get("email") ?? "").trim();
  if (email.length > 254 || !emailPattern.test(email))
    return reply(false, "Please enter a valid email address.");

  const vars = env as unknown as Vars;
  if (!vars.RESEND_API_KEY) {
    console.error("Contact form: RESEND_API_KEY is not set.");
    return reply(
      false,
      "Sorry, the form isn't working right now. Please email contactus@codersmill.com.",
      503,
    );
  }

  const { error } = await new Resend(vars.RESEND_API_KEY).emails.send({
    from: vars.CONTACT_FROM || defaultFrom,
    to: vars.CONTACT_TO || defaultTo,
    replyTo: email,
    subject: `${source}: ${email}`,
    text: [
      `${email} filled in the form "${source}" on codersmill.com.`,
      "",
      "Reply to this email to answer them directly.",
    ].join("\n"),
  });
  if (error) {
    console.error("Contact form: Resend error", error);
    return reply(
      false,
      "Sorry, we couldn't send that. Please try again later.",
      502,
    );
  }
  return reply(true, "Thanks! We'll be in touch soon.");
}
