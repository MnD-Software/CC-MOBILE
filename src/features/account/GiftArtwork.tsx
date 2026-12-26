import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Platform, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { svgUri } from "@/components/ui/svg-uri";
import { money } from "../commerce/contracts";

// Satin bands, folded tails and two loop linings share a single cached image.
const wrapping = {
  uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="380" viewBox="0 0 360 190" preserveAspectRatio="none">
<defs>
<linearGradient id="band"><stop stop-color="#98451f"/><stop offset=".06" stop-color="#ffe6a2"/><stop offset=".16" stop-color="#da873d"/><stop offset=".57" stop-color="#fff0b2"/><stop offset=".93" stop-color="#edab52"/><stop offset="1" stop-color="#fff3bd"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2=".9" y2=".45"><stop stop-color="#ad501d"/><stop offset=".19" stop-color="#ffda83"/><stop offset=".36" stop-color="#fff1b9"/><stop offset=".59" stop-color="#edab46"/><stop offset=".85" stop-color="#aa4b18"/><stop offset="1" stop-color="#ffe69e"/></linearGradient>
<linearGradient id="fold" x2=".2" y2="1"><stop stop-color="#642116"/><stop offset=".46" stop-color="#ba6226"/><stop offset="1" stop-color="#ffd582"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#ff6c97" stop-opacity=".62"/><stop offset="1" stop-color="#ff5189" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="291" cy="63" rx="180" ry="151" fill="url(#halo)"/>
<g fill="none" stroke="#ffd6b2" stroke-opacity=".27" stroke-width=".5">
${Array.from({ length: 12 }, (_, i) => `<path d="M${83 + i * 7} 202 Q${226 + i * 4} ${90 + i * 5} 380 ${145 - i * 8} M-20 ${54 + i * 4} Q 81 ${22 + i * 3} ${164 + i * 6} -15"/>`).join("")}
</g>
<rect x="6" y="6" width="348" height="178" rx="15" stroke="#FFE1AA" stroke-width=".85" fill="none" opacity=".64"/>
<path d="M264 0h31v190h-31z" fill="#53012b" opacity=".36"/>
<path d="M263 0h27v190h-27z" fill="url(#band)"/>
<g transform="translate(276 75) rotate(-12)">
${[1, -1]
  .map(
    (s, i) => `<g transform="scale(${s} 1) rotate(${i ? 9 : 0})">
<path d="M-2 5Q-16 42 -63 ${73 - i * 15}L-52 45 -75 39 Q-30 28 -13 -3Z" fill="#500528" opacity=".32"/>
<path d="M0 1Q-15 42 -62 ${68 - i * 15}L-51 40 -73 35 Q-26 23 -11 -6Z" fill="url(#gold)" stroke="#ffde86" stroke-width=".65"/>
<path d="M-4 5Q-26 33 -55 41Q-27 29 -11 3" fill="#a54819" opacity=".47"/>
<path d="M-4 10C-30 23 -70 21 -68 -3L-59 -32Q-51 -65 -3 -7Z" fill="#510029" opacity=".32"/>
<path d="M-1 5C-42 24 -71 13 -66 -12L-58 -37Q-47 -61 -2 -9Z" fill="url(#gold)" stroke="#ffda85" stroke-width="1"/>
<path d="M0 6C-26 14 -69 19 -64 -6C-60 -23 -27 -11 0 6Z" fill="url(#fold)" stroke="#ffdf8c" stroke-width="1.4"/>
${Array.from({ length: 8 }, (_, j) => `<path d="M-5 ${-j * 0.79}Q-32 ${-18 - j * 3.9} ${-63 + j * 0.8} ${-11 - j * 3.52}" fill="none" stroke="#fff5ab" stroke-width=".55" opacity=".36"/>`).join("")}
<path d="M-4 -2Q-31 -34 -55 -34Q-32 -36 -4 -2" fill="#fff7c2"/>
</g>`,
  )
  .join("")}
<rect x="-12" y="-13" width="25" height="25" rx="7" transform="rotate(8)" fill="url(#band)" stroke="#ffda90"/>
<path d="M0 6C-17 -4 -4 -10 0 -5 C5 -10 16 -4 0 6" fill="#9D0649" stroke="#FFF3C3" stroke-width="1"/>
</g>
<g fill="#fff4c3">
${[
  [109, 36, 4],
  [136, 53, 1.6],
  [229, 22, 3],
  [330, 102, 6],
  [185, 83, 4],
  [308, 158, 3],
  [196, 164, 1.5],
  [290, 24, 5],
  [95, 84, 2],
  [239, 144, 4],
]
  .map(
    ([x, y, s]) =>
      `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -1.5 Q.1 -.1 1 0 Q.1 .1 0 1.5 Q-.1 .1 -1 0 Q-.1 -.1 0 -1.5"/>`,
  )
  .join("")}
</g></svg>`),
};

export function GiftArtwork({
  amount,
  note,
  compact = false,
}: {
  amount?: number;
  note?: string;
  compact?: boolean;
}) {
  return (
    <>
      <LinearGradient
        colors={["#53022E", "#980444", "#CC075B", "#851043"]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={[styles.card, compact ? styles.thumbnail : styles.full]}
      >
        <Image
          source={wrapping}
          accessible={false}
          contentFit="fill"
          style={StyleSheet.absoluteFill}
        />
        <Image
          source={require("../../../assets/cake-city-logo.png")}
          tintColor="#FFF8E9"
          contentFit="contain"
          accessible={false}
          style={compact ? styles.miniLogo : styles.logo}
        />
        {!compact ? (
          <View style={{ width: "60%", gap: 4 }}>
            <Text style={styles.label}>GIFT CARD</Text>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
              {money(amount ?? 0)}
            </Text>
          </View>
        ) : null}
      </LinearGradient>
      {note?.trim() ? (
        <View style={styles.paper}>
          <Text style={styles.note}>{note.trim()}</Text>
        </View>
      ) : null}
    </>
  );
}
const styles = StyleSheet.create({
  card: { overflow: "hidden", justifyContent: "space-between" },
  thumbnail: {
    borderRadius: 6,
    width: 48,
    height: 31,
    justifyContent: "center",
    paddingLeft: 3,
  },
  full: {
    borderRadius: 19,
    width: "100%",
    minHeight: 164,
    padding: 19,
    gap: 21,
  },
  logo: { width: 74, height: 51 },
  miniLogo: { width: 20, height: 15 },
  label: {
    fontSize: 10,
    letterSpacing: 2.1,
    fontWeight: "700",
    color: "#FFDF9B",
  },
  value: {
    color: "#FFFCF3",
    fontWeight: "700",
    fontSize: 31,
    letterSpacing: -0.75,
    fontFamily: Platform.OS === "ios" ? "System" : undefined,
  },
  paper: { backgroundColor: "#FFF7EA", borderRadius: 15, padding: 15 },
  note: {
    color: "#53263B",
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    fontStyle: "italic",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
});
