import { svgUri } from "../../components/ui/svg-uri";
import { Image } from "expo-image";
import { useTheme } from "@/theme/ThemeProvider";
import type { Icing } from "./diy-spec";

/** Original bakery-tool vectors, bundled inline so neither icon needs a network request. */
export function IcingGlyph({ kind }: { kind: Icing }) {
  const { colors } = useTheme();
  const paths =
    kind === "soft"
      ? `<path d="M13 9 9 5l7 1 5-3 1 7" fill="url(#shine)"/>
       <path d="M13 9C7 15 12 25 26 33l8-8C26 11 19 5 13 9Z" fill="url(#shine)"/>
       <path d="m26 33 3 8 8-10-3-6Z" fill="#FFFFFF"/>
       <path d="m16 12 9 13M29 41c-8 6-16 2-12-1 2-2 4 0 1 1" fill="none"/>`
      : `<g transform="rotate(-38 24 24)">
         <rect x="3" y="21" width="11" height="7" rx="3.5" fill="url(#shine)"/>
         <rect x="34" y="21" width="11" height="7" rx="3.5" fill="url(#shine)"/>
         <rect x="12" y="14" width="24" height="21" rx="5" fill="url(#shine)"/>
         <path d="M17 19h14" stroke="#FFFFFF" stroke-width="3"/>
       </g>
       <path d="M9 41c5-4 8-2 15-2h13" fill="none"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
    <defs><linearGradient id="shine" x2=".8" y2="1"><stop stop-color="#FFFFFF"/><stop offset="1" stop-color="${colors.brandLight}"/></linearGradient></defs>
    <g stroke="${colors.brandStrong}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
  </svg>`;
  return (
    <Image
      source={{ uri: svgUri(svg) }}
      contentFit="contain"
      accessible={false}
      style={{ width: 42, height: 42 }}
    />
  );
}
