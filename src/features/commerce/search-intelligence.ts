const directCorrections: Record<string, string> = {
  biscuit: "cookie",
  biscuits: "cookies",
  cupakes: "cupcakes",
  bday: "birthday",
  bdays: "birthday",
  bdae: "birthday",
  birthdays: "birthday",
  bithday: "birthday",
  birthdaycake: "birthday cake",
  anniv: "anniversary",
  grad: "graduation",
  weddingcake: "wedding cake",
  babyshower: "baby shower",
  choc: "chocolate",
  choco: "chocolate",
  redvelvet: "red velvet",
  blackforest: "black forest",
  whiteforest: "white forest",
  vanila: "vanilla",
  customised: "custom",
  customized: "custom",
  choclate: "chocolate",
  choclatee: "chocolate",
  chcolate: "chocolate",
  velvett: "velvet",
  custome: "custom",
};

function normaliseToken(token: string) {
  return token.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * A deliberately small, transparent safety net for common Cake City search
 * typos and abbreviations. It never invents product matches: the corrected
 * phrase is still sent to the live catalogue boundary for real results.
 */
export function suggestedSearchTerm(value: string) {
  const original = value.trim().replace(/\s+/g, " ");
  if (!original) return null;
  const corrected = original
    .replace(/\bcup[ -]+cake(s?)\b/gi, "cupcake$1")
    .split(" ")
    .map((token) => {
      const key = normaliseToken(token);
      const replacement = Object.hasOwn(directCorrections, key)
        ? directCorrections[key]
        : null;
      return replacement ?? token;
    })
    .join(" ");
  return corrected.toLocaleLowerCase() === original.toLocaleLowerCase()
    ? null
    : corrected;
}

export const browseSearchIdeas = [
  "Chocolate cake",
  "Birthday cake",
  "Red velvet",
  "Custom cake",
  "Cupcakes",
  "Cookies",
] as const;
