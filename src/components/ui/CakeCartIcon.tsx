import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useState } from "react";
import { useTheme } from "@/theme/ThemeProvider";

// The slice forms the basket. Keep the handle and both wheels legible at 32 px.
function basket() {
  const ink = "#482137";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 48 48">
    <defs>
      <linearGradient id="berry" x1="0" y1="0" x2=".4" y2="1">
        <stop stop-color="#FF81BD"/><stop offset="1" stop-color="#EC008C"/>
      </linearGradient>
    </defs>
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="M13 18L31 9Q38 10 41 18L37.8 30H16Z" fill="#FFDA98" stroke="#AC4261" stroke-width="1.6"/>
      <path d="M15 23.7H39L38 27H16Z" fill="#FFF8E8"/>
      <path d="M14 22H40" stroke="#DE5283" stroke-width="1.8"/>
      <path d="M12 17.5L30 8.9Q38 9 41 17.5V20Q39 23 36 20Q34 17 32 20V22Q29 26 27 22V20Q25 17 22 20Q19 23 16 20L13 20Z" fill="url(#berry)"/>
      <path d="M16 17L30.5 10Q36 11 38.5 16Z" fill="#FFB6D8"/>
      <path d="M25 10Q24 5 29 3" stroke="${ink}" stroke-width="2.6" fill="none"/>
      <circle cx="24" cy="11.5" r="4.6" fill="#DA0066"/>
      <circle cx="22.7" cy="10.1" r="1.35" fill="#FFF3F8"/>
      <path d="M3 9H8Q10 9 10.5 11L15.7 32Q16 34 19 34H38M13 18H42L39 29Q38.5 30 37 30H16" stroke="${ink}" stroke-width="3.2" fill="none"/>
      <path d="M3 9H7" stroke="#00AEEF" stroke-width="4.5"/>
      <g fill="${ink}"><circle cx="20" cy="40.5" r="3.5"/><circle cx="35.5" cy="40.5" r="3.5"/></g>
    </g>
  </svg>`;
  return { uri: "data:image/svg+xml;utf8," + encodeURIComponent(svg) };
}

const light = basket();
// Leave a dark gap between the sponge and chassis so the cart reads at 1x.
const dark = {
  uri:
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 48 48">
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="M15 18H42L39 28Q38.6 29 37.5 29H18Z" fill="#FFD9A9"/>
      <path d="M16.4 22H41L40.2 25H17Z" fill="#B83A69"/>
      <path d="M14 17L32 9Q39 10 42 17V20Q39 23 36 20Q33 17 31 21Q29 24 26 20Q24 18 21 20Q18 22 15 20Z" fill="#FF76AE"/>
      <path d="M14 17L32 9Q39 10 42 17Z" fill="#FFF2DA"/>
      <path d="M27 10Q26 5 31 3" stroke="#FFA4CC" stroke-width="2.6" fill="none"/>
      <circle cx="26" cy="11" r="4.7" fill="#FA397D" stroke="#60223D" stroke-width="1.2"/>
      <circle cx="24.6" cy="9.7" r="1.25" fill="#FFF4FB"/>
      <path d="M4 9H8Q10 9 10.6 12L15.8 32Q16.4 34 19 34H39" stroke="#FFEDF6" stroke-width="3.3" fill="none"/>
      <path d="M3.5 9H7" stroke="#70D9FF" stroke-width="4"/>
      <g fill="#FFEDF6"><circle cx="20" cy="40.5" r="3.4"/><circle cx="36" cy="40.5" r="3.4"/></g>
    </g>
  </svg>`),
};

export function CakeCartIcon() {
  const { colors, isDark } = useTheme();
  const [failed, setFailed] = useState<boolean | null>(null);
  if (failed === isDark)
    return <Ionicons name="cart-outline" size={25} color={colors.ink} />;
  return (
    <Image
      key={isDark ? "night" : "day"}
      accessible={false}
      source={isDark ? dark : light}
      contentFit="contain"
      style={{ width: 29, height: 29 }}
      onError={() => setFailed(isDark)}
    />
  );
}
