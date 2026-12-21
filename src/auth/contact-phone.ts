// Customer contact details only. Rider credentials and payment provider
// identifiers have their own rules.
export function contactPhone(value: string) {
  return value.replace(/[\s().-]/g, "").replace(/^00/, "+");
}

export function validContactPhone(value: string) {
  return /^(?:\+[1-9]\d{6,14}|(?:254|0)[17]\d{8})$/.test(contactPhone(value));
}
