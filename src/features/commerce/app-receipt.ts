import type { AppOrder } from "./app-orders";
import { RECEIPT_LOGO } from "./receipt-logo";
import { orderLabel, receiptLabel } from "./customer-reference";

const escape = (value: unknown) =>
  String(value ?? "")
    .replace(/&#(\d+);/g, (_, n: string) =>
      String.fromCodePoint(Math.min(Number(n), 0x10ffff)),
    )
    .replace(/&amp;/g, "&")
    .replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
const amount = (minor: number) =>
  `KES ${(minor / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pretty = (value: unknown) =>
  String(value ?? "")
    .replace(/^pa_/, "")
    .replace(/[_-]+/g, " ");

export function appReceiptHtml(order: AppOrder) {
  if (
    !order.paid_at ||
    !order.snapshot ||
    !["completed", "reversed"].includes(order.payment_state)
  )
    throw Error("A receipt requires a verified payment.");
  const s = order.snapshot,
    c = s.checkout,
    b =
      c.billing && typeof c.billing === "object"
        ? (c.billing as Record<string, unknown>)
        : {},
    pickup = c.fulfilment === "pickup";
  const name = [b.first_name, b.last_name].filter(Boolean).join(" ");
  const date = new Date(order.paid_at).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const title = order.review_checkout
    ? "Order confirmation"
    : order.payment_test
      ? "Test receipt"
      : "Payment receipt";
  const collected =
    order.review_checkout || order.payment_test ? 0 : order.total_minor;
  const row = (label: string, value: number) =>
    `<div class="sum-row"><span>${escape(label)}</span><strong>${amount(value)}</strong></div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · ${escape(receiptLabel(order))}</title><style>
@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#21131B;background:#fff;font:14px/1.5 Arial,Helvetica,sans-serif}
.receipt{max-width:700px;margin:auto;padding:32px}
.header{display:flex;justify-content:space-between;gap:24px;align-items:center;padding-bottom:24px;border-bottom:1px solid #DECED7}
.logo{width:125px;height:auto;max-height:90px;object-fit:contain}
.heading{text-align:right}
.reference{font-size:11px;color:#62515C;overflow-wrap:anywhere}h1{font-size:24px;line-height:1.2;margin:5px 0 10px;font-weight:700}h2{font-size:14px;margin:4px 0}
.status{display:inline-block;margin-top:8px;padding:4px 10px;background:#E9F7EF;border-radius:14px;font-size:11px;color:#145D40;font-weight:bold}
.reversed{background:#FFEBE9;color:#922429}
.notice{margin:18px 0;padding:12px;background:#FFF1D6;color:#8C5300;font-weight:700}
.meta{display:flex;gap:20px;padding:18px;background:#F9F4F7;border-radius:12px;margin-top:20px;overflow-wrap:anywhere}
.meta>div{flex:1;min-width:0}
.label{display:block;color:#62515C;font-size:10px;text-transform:uppercase;letter-spacing:.7px}
.muted,.details{font-size:11px;color:#62515C;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;margin:22px 0}th{text-align:left;color:#62515C;letter-spacing:1px;text-transform:uppercase;font-size:11px;font-weight:600;border-bottom:1px solid #E1DAE0;padding:10px 0}td{overflow-wrap:anywhere;padding:14px 0;border-bottom:1px solid #E1DAE0;vertical-align:top}th:last-child,td:last-child{text-align:right;white-space:nowrap}th:nth-child(2),td:nth-child(2){text-align:center;width:50px}
.product{font-weight:600}
.message{font-size:11px;display:block}
.summary-wrap{display:flex;justify-content:flex-end}
.summary{width:320px;max-width:100%}
.sum-row{display:flex;justify-content:space-between;gap:20px;padding:7px 0}
.sum-row strong{font-variant-numeric:tabular-nums}
.grand{margin:10px 0 18px;background:#481933;color:#fff;padding:7px 16px;border-radius:10px}
.grand>.sum-row:first-child{font-size:17px;font-weight:bold}
.grand>.sum-row+div{border-top:1px solid #B896A7;font-size:12px}
.fulfilment{margin:24px 0;padding:16px 0;border-top:1px solid #E1DAE0}
.thanks{margin-top:22px;padding-top:16px;border-top:1px solid #E1DAE0}
.thanks strong{display:block;font-size:14px;color:#B80068}footer{margin-top:18px;font-size:9px;color:#62515C;line-height:1.6}
.download-actions{max-width:700px;margin:16px auto;padding:0 32px}
.download-actions button{background:#AD0063;color:#fff;border:0;border-radius:10px;padding:12px 20px;font:600 14px Arial;cursor:pointer}tr,.meta,.summary,.fulfilment,.thanks{break-inside:avoid}@media(max-width:480px){.receipt{padding:20px 16px}
.header{gap:12px}
.logo{width:105px}h1{font-size:21px}
.meta{flex-direction:column;gap:12px}
.grand>.sum-row:first-child{font-size:15px}
.heading{max-width:60%}
.summary{width:100%}}@media print{.download-actions{display:none}
.receipt{padding:0;max-width:none}
.header,.notice,.meta,.grand,.status{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><main class="receipt"><header class="header"><img class="logo" src="${RECEIPT_LOGO}" alt="Cake City logo"><div class="heading"><h1>${title}</h1><div class="reference">${order.order_number ? escape(receiptLabel(order)) : `RCPT-${escape(order.reference)}`}</div><span class="status ${order.payment_state === "reversed" ? "reversed" : ""}">${order.payment_state === "reversed" ? "Payment reversed" : order.review_checkout ? "Order confirmed" : order.payment_test ? "Simulated payment" : "Payment confirmed"}</span></div></header>
 ${order.environment === "sandbox" && !order.review_checkout ? '<div class="notice">SANDBOX — NOT A LIVE SALE</div>' : ""}${order.payment_test && !order.review_checkout ? '<div class="notice">SIMULATED TEST RECEIPT — NO MONEY CHARGED</div>' : ""}${order.payment_state === "reversed" ? '<div class="notice">PAYMENT REVERSED — CONTACT CAKE CITY. This receipt does not represent a retained payment.</div>' : ""}
 <section class="meta"><div><span class="label">Prepared for</span><h2>${escape(name || "Cake City customer")}</h2><span class="muted">${escape(b.email)}<br>${escape(b.phone)}</span></div><div><span class="label">Order details</span><h2>${escape(orderLabel(order))}</h2><span class="muted">${escape(date)}</span></div><div><span class="label">${pickup ? "Collection" : "Delivery"}</span><h2>${pickup ? "Branch pickup" : escape(c.recipient_name || name)}</h2><span class="muted">${pickup ? escape(s.pickup_instructions || "") : escape(b.address)}${!pickup && b.area ? "<br>" + escape(b.area) : ""}</span></div></section>
 <table><thead><tr><th>Item</th><th>Qty</th><th>Line total</th></tr></thead><tbody>${s.lines.map((l) => `<tr><td><span class="product">${escape(l.name)}</span><div class="details">${escape(l.selection.size)}${Array.isArray(l.selection.variation_attributes) ? l.selection.variation_attributes.map((a) => ` · ${escape(pretty(a.attribute))}: ${escape(pretty(a.value))}`).join("") : ""}${l.quantity > 1 ? "<br>" + amount(l.unit_minor) + " each" : ""}</div>${l.selection.message ? `<span class="message">“${escape(l.selection.message)}”</span>` : ""}</td><td>${l.quantity}</td><td><strong>${amount(l.line_minor)}</strong></td></tr>`).join("")}</tbody></table>
 <section class="summary-wrap"><div class="summary">${row("Products & extras", s.subtotal_minor)}${!pickup || s.delivery_minor ? row(pickup ? "Pickup / transport" : "Delivery", s.delivery_minor) : ""}${s.discount_minor ? row(s.staff_benefit ? "Staff cake savings" : "Coupon savings", -s.discount_minor) : ""}${s.tax_minor ? row("Tax component", s.tax_minor) : ""}<div class="grand">${row(order.review_checkout ? "Order value" : "Total", order.total_minor)}${collected !== order.total_minor || order.payment_state === "reversed" ? row(order.payment_state === "reversed" ? "Originally collected" : "Amount collected", collected) : ""}</div></div></section>
 ${s.route ? `<section class="fulfilment"><span class="label">Your route</span><h2>${escape(s.route.origin_name)} → ${escape(s.route.destination_name)}</h2><span class="muted">${escape(s.route.destination_address)}<br>${escape(s.route.distance_meters / 1000)} km by road · ${escape(s.route.rate)}</span></section>` : ""}<div class="details">${order.tracking_id ? `Transaction reference: ${escape(order.tracking_id)}` : ""}</div><section class="thanks"><strong>Thank you for choosing Cake City.</strong></section><footer>This is an app ${order.review_checkout ? "order confirmation" : "payment receipt"}, not an eTIMS tax invoice. Values are in Kenyan shillings.</footer></main></body></html>`;
}
