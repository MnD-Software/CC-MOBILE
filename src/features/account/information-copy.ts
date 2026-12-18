/** Older app imports include the website's sidebar after the policy. */
export function informationParagraphs(body: string) {
  const article = body
    .replace(/\r\n?/g, "\n")
    .split(
      /(?:^|\n)[ \t]*(?:Close[ \t]*\n\s*Categories|Categories\s*\n\s*Cake City Proud Moments|Recent Posts\s*\n\s*USIU Activation|Quick view)\s*(?=\n|$)/i,
      1,
    )[0];
  return article
    .split(/\n\s*\n/)
    .map((p) => p.trim().replace(/^Suggested text:\s*/i, ""))
    .filter(Boolean);
}
