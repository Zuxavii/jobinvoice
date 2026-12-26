// JobInvoice — send an invoice email with the PDF attached, via Resend.
// Setup needed once: RESEND_API_KEY env var (and MAIL_FROM after domain verification).
// Until RESEND_API_KEY is set, this answers {configured:false} and the app
// falls back to its normal share-sheet behaviour — nothing breaks.

const jsonHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(obj, status){
  return new Response(JSON.stringify(obj), {status: status || 200, headers: jsonHeaders});
}

export default async (req) => {
  if(req.method === "OPTIONS") return new Response(null, {status: 204, headers: jsonHeaders});
  if(req.method !== "POST") return json({error: "POST only"}, 405);

  const key = process.env.RESEND_API_KEY;
  if(!key) return json({configured: false}, 503);

  let body;
  try{ body = await req.json(); }catch(e){ return json({error: "bad request"}, 400); }

  const to = String(body.to || "").trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({error: "invalid email"}, 400);

  const subject = String(body.subject || "Invoice").slice(0, 200);
  const text = String(body.text || "").slice(0, 8000);
  const pdf = String(body.pdf || ""); // base64, no data: prefix
  const filename = String(body.filename || "invoice.pdf").replace(/[^\w.\-]/g, "").slice(0, 100);

  if(pdf.length > 4000000) return json({error: "attachment too large"}, 413);

  const from = process.env.MAIL_FROM || "JobInvoice <onboarding@resend.dev>";

  const payload = { from, to: [to], subject, text };
  if(pdf) payload.attachments = [{filename, content: pdf}];

  let r;
  try{
    r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {Authorization: "Bearer " + key, "Content-Type": "application/json"},
      body: JSON.stringify(payload),
    });
  }catch(e){
    return json({error: "network error"}, 502);
  }

  const data = await r.json().catch(() => ({}));
  if(!r.ok) return json({error: "send failed", detail: data}, 502);
  return json({ok: true, id: data.id});
};