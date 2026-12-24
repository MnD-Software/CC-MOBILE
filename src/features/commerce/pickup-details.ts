import type { AppOrder } from "./app-orders";

// Older receipts only stored a sentence. Split known templates, keeping any
// free-form instructions intact and never looking up today's branch instead.
export function pickupDetails(snapshot: AppOrder["snapshot"]) {
  const raw = snapshot?.pickup_instructions?.trim() ?? "";
  const standard = raw.match(
    /^Collect from (.+?), (?:once your cake is ready|after your order is marked ready)\. Present your (?:APP )?order reference\.?$/i,
  );
  const legacy = standard?.[1].split(/,\s*(?=Cake City,)/i);
  const branch = snapshot?.pickup_branch;
  const route = snapshot?.route;
  const name =
    branch?.name ||
    route?.destination_name ||
    (legacy?.length === 2 ? legacy[0] : legacy?.[0].split(", ")[0]) ||
    "";
  const address =
    branch?.address ||
    route?.destination_address ||
    standard?.[1].slice(name.length).replace(/^,\s*/, "") ||
    "";
  let detail = address.replace(/^Cake City,\s*/i, "");
  if (name && detail.toLowerCase().startsWith(name.toLowerCase() + ","))
    detail = detail.slice(name.length + 1).trim();
  if (detail.toLowerCase() === name.toLowerCase()) detail = "";
  return {
    name,
    address: detail,
    instruction: standard
      ? "Show your order reference when your cake is ready."
      : [name, address].includes(raw)
        ? ""
        : raw,
    mapQuery: address ? [name, detail].filter(Boolean).join(", ") : "",
  };
}

export function readableOptions(raw: string) {
  const text = raw.trim();
  const match = text.match(
    /^(\d+(?:\.\d+)?)\s*(kg|g)(?:\s*[-(]?\s*serves[-\s]+(\d+)\)?)?$/i,
  );
  if (match)
    return [
      match[1] + " " + match[2].toLowerCase(),
      ...(match[3] ? ["Serves " + match[3]] : []),
    ];
  if (/^(egg|eggless|with-egg|without-egg)$/i.test(text))
    return [/^(eggless|without-egg)$/i.test(text) ? "Eggless" : "With egg"];
  return [text];
}
