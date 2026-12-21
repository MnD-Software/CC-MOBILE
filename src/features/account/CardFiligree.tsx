import { svgUri } from "../../components/ui/svg-uri";
import { Image } from "expo-image";
import { StyleSheet } from "react-native";

// One static layer of fine, piped curves. The centre stays clear for the balance.
const waves = Array.from({ length: 16 }, (_, i) => {
  const path = `M${195 + i * 8} -8 C${352 + i * 5} ${11 + i * 2} ${271 + i * 5} ${112 - i * 3} 380 ${141 + i * 4}`;
  return `<path d="${path}" stroke-width="${i % 4 === 0 ? 1.6 : 0.65}" ${i % 4 === 0 ? 'stroke-dasharray="0.3 4.2"' : ""}/>`;
}).join("");
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="675" viewBox="0 0 360 225" preserveAspectRatio="none">
  <defs>
    <linearGradient id="foil" x1="0" y1="0" x2="1" y2=".5">
      <stop stop-color="#fff" stop-opacity=".1"/>
      <stop offset=".4" stop-color="#fff" stop-opacity=".64"/>
      <stop offset=".7" stop-color="#2b1827" stop-opacity=".26"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".7"/>
    </linearGradient>
  </defs>
  <g fill="none" stroke="url(#foil)" stroke-linecap="round">
    ${waves}
    <g transform="translate(290 225) scale(-.8 -.65)" opacity=".65">${waves}</g>
  </g>
</svg>`;
const source = {
  uri: svgUri(artwork),
};

export function CardFiligree() {
  return (
    <Image
      accessible={false}
      pointerEvents="none"
      source={source}
      contentFit="fill"
      transition={0}
      style={[StyleSheet.absoluteFill, { opacity: 0.52 }]}
    />
  );
}
