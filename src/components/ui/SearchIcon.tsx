import { Image } from "expo-image";
import { useTheme } from "@/theme/ThemeProvider";

const artwork = (
  dark: boolean,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 48 48">
  <defs>
    <linearGradient id="pearl" x1="0" y1="0" x2=".6" y2="1">
      <stop stop-color="${dark ? "#443443" : "#FFFFFF"}"/><stop offset=".55" stop-color="${dark ? "#302631" : "#FFFAFC"}"/><stop offset="1" stop-color="${dark ? "#251C26" : "#FFE0F1"}"/>
    </linearGradient>
    <radialGradient id="lens" cx=".34" cy=".24" r=".83">
      <stop stop-color="#E6FBFF"/><stop offset=".68" stop-color="#87E1FF"/><stop offset="1" stop-color="#38ACE1"/>
    </radialGradient>
    <linearGradient id="icing" x1=".3" y1="0" x2=".8" y2="1">
      <stop stop-color="#FF7DBA"/><stop offset=".5" stop-color="#EE1688"/><stop offset="1" stop-color="#AC005E"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="24" r="23.25" fill="url(#pearl)" stroke="${dark ? "#65425A" : "#F4B7D6"}"/>
  <path d="M9 9A21 21 0 0 1 39 9" fill="none" stroke="${dark ? "#705469" : "white"}" stroke-width="2" stroke-linecap="round"/>
  <path d="m27 27 8.7 9.2" stroke="#71224C" stroke-width="5" stroke-linecap="round"/>
  <path d="m30.5 30.8 5.9 6.2" stroke="url(#icing)" stroke-width="7" stroke-linecap="round"/>
  <path d="m31.4 29.9 5.5 5.7" stroke="#FFB6D7" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="19.8" cy="20.2" r="11.7" fill="#A60059"/>
  <circle cx="19.8" cy="19.4" r="11.1" fill="url(#icing)"/>
  <circle cx="19.8" cy="19.6" r="8.65" fill="url(#lens)" stroke="#8F2459" stroke-width=".7"/>
  <path d="M13.7 18.8q.7-4.1 5.1-5.1" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M21 26q3.2-.4 4.6-3.7" fill="none" stroke="#D8FFFF" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M34.7 6.3Q35.6 12 40.3 13q-4.9.7-5.6 6.5Q34 14 29 13q5-.8 5.7-6.7Z" fill="#FFC235" stroke="#E98B16" stroke-width=".65"/>
  <path d="M11.7 30.5q.4 3.7 3.6 4.1-3.2.6-3.6 4.4-.6-3.8-3.5-4.4 3-.5 3.5-4.1Z" fill="#ED559F"/>
</svg>`;
const iconSource = (dark: boolean) => ({
  uri: "data:image/svg+xml;utf8," + encodeURIComponent(artwork(dark)),
});
const lightSource = iconSource(false);
const darkSource = iconSource(true);

export function SearchIcon({ size = 32 }: { size?: number }) {
  const { isDark } = useTheme();
  return (
    <Image
      accessible={false}
      source={isDark ? darkSource : lightSource}
      contentFit="contain"
      style={{ width: size, height: size }}
    />
  );
}
