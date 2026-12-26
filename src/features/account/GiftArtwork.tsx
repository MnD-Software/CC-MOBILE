import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/theme/ThemeProvider";
import { Pressable, Platform, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui/Typography";
import { svgUri } from "@/components/ui/svg-uri";
import { money } from "../commerce/contracts";

// Satin bands, folded tails and two loop linings share a single cached image.
const themes = [
  {
    id: "berry",
    name: "Berry",
    colors: ["#35001E", "#810437", "#BF1059", "#74143B"],
    glow: "#FF6C97",
    stage: ["#130D1F", "#42122E", "#1E0B21"],
  },
  {
    id: "ocean",
    name: "Midnight",
    colors: ["#060D22", "#192F64", "#244991", "#142144"],
    glow: "#66A7FF",
    stage: ["#080F22", "#162E56", "#0A0C24"],
  },
  {
    id: "jade",
    name: "Jade",
    colors: ["#06242C", "#07514D", "#0A7966", "#083D43"],
    glow: "#59E3B7",
    stage: ["#09141A", "#123E3B", "#080F1A"],
  },
  {
    id: "violet",
    name: "Orchid",
    colors: ["#230D45", "#541779", "#8237AE", "#452D7E"],
    glow: "#E28DFB",
    stage: ["#130B23", "#381754", "#170F2A"],
  },
] as const;
const charms = ["heart", "star", "bloom"] as const;
const ribbons = ["gold", "silver"] as const;
export function giftFinish(value?: string) {
  const [colour, metal, jewel] = (value ?? "").split("-");
  const theme = themes.find((t) => t.id === colour) ?? themes[0];
  const ribbon = ribbons.find((r) => r === metal) ?? ribbons[0];
  const charm = charms.find((c) => c === jewel) ?? charms[0];
  return { theme, ribbon, charm };
}

const jewels = {
  star: `<path d="M0 -24L7 -8L25 -7L11 5L15 22L0 13L-15 22L-11 5L-25 -7L-7 -8Z" fill="url(#gold)" stroke="#FFFADE" stroke-width="1.5"/>
    <path d="M0 -16L5 -5L17 -4L8 4L10 15L0 9L-10 15L-8 4L-17 -4L-5 -5Z" fill="url(#ruby)"/><path d="M0 -16L0 1 -16 -4 -5 -5Z" fill="#FFEBFF" opacity=".46"/> `,
  bloom: `${Array.from({ length: 8 }, (_, i) => `<ellipse transform="rotate(${i * 45})" cy="-11" rx="8" ry="13" fill="url(#gold)" stroke="#FFF7D6"/>`).join("")}
  <circle r="11" fill="url(#ruby)" stroke="#FFF4BC" stroke-width="2"/><circle cx="-4" cy="-5" r="2.5" fill="#fff"/>`,
};
const silver: Record<string, string> = {
  "#98451f": "#495579",
  "#ffe6a2": "#ffffff",
  "#da873d": "#97A7C0",
  "#fff0b2": "#F9FFFF",
  "#edab52": "#A2B0D1",
  "#fff3bd": "#FFFFFF",
  "#ad501d": "#48516C",
  "#ffda83": "#DCE9FA",
  "#fff1b9": "#FFFFFF",
  "#edab46": "#B3C5DA",
  "#aa4b18": "#56647E",
  "#ffe69e": "#F1F7FF",
  "#642116": "#273253",
  "#ba6226": "#687696",
  "#ffd582": "#E4F0FA",
  "#ffde86": "#DEE8FF",
  "#ffda85": "#DEE8FF",
  "#ffdf8c": "#FFFFFF",
  "#ffe1aa": "#D8E9FF",
  "#fff5ab": "#EEF0FF",
  "#fff7c2": "#FFFFFF",
  "#ffda90": "#F8FFFF",
  "#fff1b6": "#FFFFFF",
  "#fff4c3": "#FFFFFF",
};

const heart = `<path d="M0 21L-20 1L-22 -9L-15 -17L-6 -17L0 -12L6 -17L15 -17L22 -9L20 1Z" stroke="url(#band)" stroke-width="2" stroke-linejoin="round" fill="#9A0039"/>
<path d="M0 -12L-6 -17H-15L-22 -9L-9 -5Z" fill="#FF96AC"/>
<path d="M0 -12L6 -17H15L22 -9L9 -5Z" fill="#FF5B80"/>
<path d="M-22 -9L-9 -5L-20 1Z M15 -17L9 -5L22 -9Z" fill="#FFF0DA"/>
<path d="M-9 -5L0 -12L9 -5L6 4L-6 4Z" fill="#EA165C"/>
<path d="M-20 1L-9 -5L-6 4L0 21Z" fill="#FC4A76"/>
<path d="M0 21L-6 4H6Z" fill="#B60041"/>
<path d="M0 21L20 1L6 4Z" fill="#E92B58"/>
<path d="M-15 -17L-9 -5L-6 -17Z" fill="#FFF" opacity=".45"/>`;
const wraps = new Map<string, { uri: string }>();
// These engraved scenes occupy the negative space between the price and the bow.
// All SVG fragments are built from local constants, never customer-entered text.
function sceneFor(theme: string) {
  switch (theme) {
    case "ocean":
      return `<defs>
      <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#64D4FF"/><stop offset="1" stop-color="#2565CF" stop-opacity="0"/></linearGradient>
      <radialGradient id="moonlight"><stop stop-color="#A1DCFF" stop-opacity=".66"/><stop offset="1" stop-color="#92ACFF" stop-opacity="0"/></radialGradient>
      </defs>
      <circle cx="150" cy="57" r="68" fill="url(#moonlight)"/>
      <path d="M160 23A32 32 0 1 0 177 76A30 30 0 0 1 160 23" fill="url(#band)" stroke="#fff4ca" stroke-width="1"/>
      <g fill="none" stroke="#C6EFFF" stroke-width=".65" opacity=".8">
       <path d="M84 68L103 95L124 85L155 109L189 84L174 60L188 35L215 20 M300 154L323 129L345 147L328 177L300 154"/>
      </g>
      ${[
        [84, 68],
        [103, 95],
        [124, 85],
        [155, 109],
        [189, 84],
        [174, 60],
        [188, 35],
        [215, 20],
        [300, 154],
        [323, 129],
        [345, 147],
        [328, 177],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#FFFFFF"/>`)
        .join("")}
      ${Array.from({ length: 44 }, (_, i) => `<circle cx="${(i * 97 + 51) % 352}" cy="${(i * 61 + 3) % 136}" r="${0.45 + (i % 4) * 0.19}" fill="#FFFFFF" opacity="${0.42 + (i % 5) * 0.1}"/>`).join("")}
      ${Array.from({ length: 6 }, (_, i) => `<path transform="translate(0 ${i * 8})" d="M0 117 C85 119 84 173 168 135S254 122 291 139Q320 148 370 100V200H0Z" fill="url(#sea)" fill-opacity=".21" stroke="#A0DFFF" stroke-opacity=".45" stroke-width=".8"/>`).join("")}`;
    case "jade":
      return `<defs>
        <linearGradient id="jadeLeaf" x1="0" y1=".7" x2="1" y2=".1"><stop stop-color="#033C40"/><stop offset=".53" stop-color="#168D75"/><stop offset="1" stop-color="#82E3A3"/></linearGradient>
      </defs>
      ${[
        [139, 211, -47, 1.01],
        [194, -22, 137, 1.04],
        [110, 2, 38, 0.56],
        [336, 210, -124, 0.96],
        [369, 144, -167, 0.68],
      ]
        .map(
          ([
            x,
            y,
            a,
            s,
          ]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
      ${Array.from({ length: 6 }, (_, i) =>
        [1, -1]
          .map(
            (
              sign,
            ) => `<g transform="translate(${i * 17} ${-i * i * 0.65}) scale(${0.97 - i * 0.074} ${sign * (1.03 - i * 0.081)}) rotate(${-i * 5 * sign})">
        <path d="M0 0Q4 -36 52 -45Q33 -39 26 -21Q18 -2 0 0Z" fill="url(#jadeLeaf)" stroke="#B3DCAC" stroke-opacity=".6" stroke-width=".75"/>
        <path d="M0 0Q10 -22 48 -43" stroke="#FFE6A2" stroke-opacity=".65" stroke-width=".9" fill="none"/>
      </g>`,
          )
          .join(""),
      ).join("")}
      <path d="M-4 0 Q60 5 133 -37" stroke="url(#band)" stroke-width="1.8" fill="none"/></g>`,
        )
        .join("")}
      <path d="M-2 91C54 40 104 67 117 115S157 205 222 193" fill="none" stroke="#F1E29F" stroke-width=".9" opacity=".7"/>`;
    case "violet":
      return `<defs>
        <linearGradient id="petal" x2=".3" y2="1"><stop stop-color="#FFF5F7"/><stop offset=".42" stop-color="#FFAEDC"/><stop offset="1" stop-color="#B22D95"/></linearGradient>
      </defs>
      <g fill="none" stroke="url(#band)" stroke-width="1.6">
        <path d="M126 204C188 148 107 93 187 56Q220 42 250 -8 M141 153Q157 102 194 103 M144 93Q120 64 118 25 M169 66Q169 39 157 0 M298 194Q321 142 359 151 M301 189Q307 132 341 110"/>
      </g>
      ${[
        [149, 162, 0.52],
        [152, 120, 1.02],
        [178, 108, 0.54],
        [135, 71, 0.44],
        [115, 39, 0.56],
        [169, 51, 1.48],
        [201, 31, 0.76],
        [222, 13, 0.43],
        [312, 161, 0.61],
        [340, 151, 1.2],
        [335, 117, 0.49],
        [80, 6, 0.54],
        [359, 10, 0.78],
      ]
        .map(
          (
            [x, y, s],
            i,
          ) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${i * 32})">
      ${Array.from(
        { length: 5 },
        (_, k) => `<g transform="rotate(${72 * k})">
        <path d="M0 0C-22 -19 -6 -30 0 -24C9 -30 17 -13 0 0" stroke="#FFF0C0" stroke-width=".6" fill="url(#petal)"/>
        <path d="M0 0L-3 -16 M0 0L3 -12" stroke="#FFF3DE" stroke-width=".55"/></g>`,
      ).join("")}
      <circle r="4" fill="url(#band)" stroke="#FFF4D8"/></g>`,
        )
        .join("")}`;
    default:
      return `<defs>
      <linearGradient id="silk" x2=".9" y2=".3"><stop stop-color="#F74382"/><stop offset=".4" stop-color="#FC87A2"/><stop offset=".69" stop-color="#E51D58"/><stop offset="1" stop-color="#76003F"/></linearGradient>
      </defs>
      <path d="M95 -24C230 20 59 125 189 213L224 209C97 102 275 62 157 -24Z" fill="url(#silk)" opacity=".55"/>
      ${Array.from({ length: 10 }, (_, i) => `<path d="M${90 + i * 8} -24C${230 + i * 5} 20 ${59 + i * 5} 125 ${189 + i * 6} 213" fill="none" stroke="#FFBDC3" stroke-width=".8" opacity=".53"/>`).join("")}
      <path d="M110 -8C258 60 47 115 184 207M190 -4C236 76 103 128 222 200" fill="none" stroke="url(#band)" stroke-width="1.5" opacity=".8"/>`;
  }
}

type Finish = ReturnType<typeof giftFinish>;
const metalStops = `
<linearGradient id="band"><stop stop-color="#98451f"/><stop offset=".06" stop-color="#ffe6a2"/><stop offset=".16" stop-color="#da873d"/><stop offset=".57" stop-color="#fff0b2"/><stop offset=".93" stop-color="#edab52"/><stop offset="1" stop-color="#fff3bd"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2=".9" y2=".45"><stop stop-color="#ad501d"/><stop offset=".19" stop-color="#ffda83"/><stop offset=".36" stop-color="#fff1b9"/><stop offset=".59" stop-color="#edab46"/><stop offset=".85" stop-color="#aa4b18"/><stop offset="1" stop-color="#ffe69e"/></linearGradient>
<linearGradient id="fold" x2=".2" y2="1"><stop stop-color="#642116"/><stop offset=".46" stop-color="#ba6226"/><stop offset="1" stop-color="#ffd582"/></linearGradient>
<radialGradient id="ruby" cx=".29" cy=".23" r=".86"><stop stop-color="#FF849C"/><stop offset=".32" stop-color="#F0095E"/><stop offset=".73" stop-color="#AE003A"/><stop offset="1" stop-color="#610630"/></radialGradient>
`;
function jewel(charm: Finish["charm"], ink: string) {
  return `<circle cy="2" r="22" fill="#160920" opacity=".38"/>
<circle r="22" fill="url(#gold)" stroke="#fff1b9" stroke-width=".85"/>
<circle r="18.9" fill="${ink}" stroke="url(#fold)" stroke-width="1.1"/>
<circle r="17.2" stroke="url(#band)" stroke-width="1.35" stroke-dasharray="1.25 2.35" fill="none"/>
<g transform="scale(.60)">${charm === "heart" ? heart : jewels[charm]}</g>
<path d="M-14 -21Q-14 -14 -7 -14Q-14 -14 -14 -7Q-14 -14 -21 -14Q-14 -14 -14 -21" fill="#fff"/>`;
}

function metalSource(xml: string, ribbon: Finish["ribbon"]) {
  return {
    uri: svgUri(
      ribbon === "gold"
        ? xml
        : xml.replace(
            /#[a-f0-9]{6}/gi,
            (hex) => silver[hex.toLowerCase()] ?? hex,
          ),
    ),
  };
}
function charmSource({ theme, ribbon, charm }: Finish) {
  const key = ["pin", theme.id, ribbon, charm].join("-");
  const cached = wraps.get(key);
  if (cached) return cached;
  const source = metalSource(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-25 -25 50 50"><defs>${metalStops}</defs>${jewel(charm, theme.colors[0])}</svg>`,
    ribbon,
  );
  wraps.set(key, source);
  return source;
}
function giftWrap({ theme, ribbon, charm }: Finish) {
  const key = [theme.id, ribbon, charm].join("-");
  const cached = wraps.get(key);
  if (cached) return cached;
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="570" viewBox="0 0 360 190" preserveAspectRatio="none">
<defs>${metalStops}<radialGradient id="halo"><stop stop-color="${theme.glow}" stop-opacity=".62"/><stop offset="1" stop-color="#ff5189" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="272" cy="53" rx="180" ry="151" fill="url(#halo)"/>
<g opacity=".86">${sceneFor(theme.id)}</g>
<defs>
<linearGradient id="satin" x1=".17" y1="0" x2=".79" y2="1"><stop stop-color="#FFF" stop-opacity=".11"/><stop offset=".34" stop-color="#FFF" stop-opacity="0"/><stop offset=".7" stop-color="#1C0017" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient>
<radialGradient id="shade"><stop stop-color="#190719" stop-opacity=".6"/><stop offset="1" stop-color="#190719" stop-opacity="0"/></radialGradient>
</defs>
<rect width="360" height="190" fill="url(#satin)"/>
<ellipse cx="272" cy="89" rx="92" ry="75" fill="url(#shade)"/>
<defs><linearGradient id="veil"><stop stop-color="${theme.colors[0]}" stop-opacity=".82"/><stop offset=".56" stop-color="${theme.colors[0]}" stop-opacity=".53"/><stop offset="1" stop-color="${theme.colors[0]}" stop-opacity="0"/></linearGradient></defs>
<rect width="176" height="190" fill="url(#veil)"/>
<rect x="6" y="6" width="348" height="178" rx="15" stroke="#FFE1AA" stroke-width=".85" fill="none" opacity=".44"/>
<path d="M266 0h26v190h-26z" fill="#53012b" opacity=".36"/>
<path d="M265 0h23v190h-23z" fill="url(#band)"/>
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
<g transform="rotate(12) scale(1 1.24)">
${jewel(charm, theme.colors[0])}
</g>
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
</g></svg>`;
  const source = metalSource(xml, ribbon);
  wraps.set(key, source);
  return source;
}
export function GiftDesigner({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { theme, ribbon, charm } = giftFinish(value);
  const { colors } = useTheme();
  const set = (colour: string, metal: string, jewel: string) =>
    onChange([colour, metal, jewel].join("-"));
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
        {themes.map((t) => {
          const selected = theme.id === t.id;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityLabel={t.name + " theme"}
              accessibilityState={{ checked: selected }}
              style={{
                minHeight: 44,
                flexBasis: 62,
                flexGrow: 1,
                justifyContent: "center",
                gap: 4,
                alignItems: "center",
              }}
              onPress={() => set(t.id, ribbon, charm)}
            >
              <View
                style={{
                  width: "100%",
                  padding: 2,
                  borderWidth: 1.5,
                  borderColor: selected ? colors.brandStrong : "transparent",
                  borderRadius: 11,
                }}
              >
                <LinearGradient
                  colors={t.colors}
                  start={{ x: 0, y: 1 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    width: "100%",
                    height: 30,
                    borderRadius: 7,
                    overflow: "hidden",
                    justifyContent: "center",
                    paddingHorizontal: 5,
                  }}
                >
                  <Image
                    source={giftWrap({ theme: t, ribbon, charm })}
                    contentFit="fill"
                    accessible={false}
                    style={StyleSheet.absoluteFill}
                  />
                  {selected ? (
                    <View
                      style={{
                        width: 16,
                        height: 16,
                        backgroundColor: "#FFFFFF",
                        borderRadius: 8,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Ionicons
                        name="checkmark"
                        size={12}
                        color={t.colors[0]}
                      />
                    </View>
                  ) : null}
                </LinearGradient>
              </View>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: selected ? "700" : "500",
                  color: selected ? colors.brandStrong : colors.muted,
                }}
              >
                {t.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 9, flexWrap: "wrap" }}>
        <View
          style={[
            styles.picker,
            { backgroundColor: colors.surfaceRaised, flexGrow: 1.15 },
          ]}
        >
          {ribbons.map((r) => (
            <Pressable
              key={r}
              accessibilityRole="radio"
              accessibilityLabel={r + " ribbon"}
              accessibilityState={{ checked: r === ribbon }}
              onPress={() => set(theme.id, r, charm)}
              style={[
                styles.choice,
                {
                  backgroundColor:
                    r === ribbon ? colors.surface : "transparent",
                },
              ]}
            >
              <LinearGradient
                colors={
                  r === "gold"
                    ? ["#A16B29", "#FFF1AC", "#CF9028"]
                    : ["#7184A0", "#FFFFFF", "#9EACC2"]
                }
                style={{ width: 14, height: 14, borderRadius: 7 }}
              />
              <Text
                style={{
                  color: colors.ink,
                  fontWeight: r === ribbon ? "700" : "500",
                  fontSize: 12,
                }}
              >
                {r === "gold" ? "Gold" : "Silver"}
              </Text>
            </Pressable>
          ))}
        </View>
        <View
          style={[styles.picker, { backgroundColor: colors.surfaceRaised }]}
        >
          {charms.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityLabel={c + " charm"}
              accessibilityState={{ checked: c === charm }}
              onPress={() => set(theme.id, ribbon, c)}
              style={[
                styles.choice,
                {
                  backgroundColor: c === charm ? colors.surface : "transparent",
                },
              ]}
            >
              <Image
                source={charmSource({ theme, ribbon, charm: c })}
                style={{ width: 27, height: 27 }}
                contentFit="contain"
                accessible={false}
              />
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

export function GiftArtwork({
  design,
  amount,
  note,
  compact = false,
}: {
  design?: string;
  amount?: number;
  note?: string;
  compact?: boolean;
}) {
  const finish = giftFinish(design);
  return (
    <>
      <LinearGradient
        colors={finish.theme.colors}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={[styles.card, compact ? styles.thumbnail : styles.full]}
      >
        <Image
          source={giftWrap(finish)}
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
          <View style={{ width: "59%", gap: 3 }}>
            <Text
              style={[
                styles.label,
                finish.ribbon === "silver" && { color: "#E7F2FF" },
              ]}
              maxFontSizeMultiplier={1.25}
            >
              GIFT CARD
            </Text>
            <Text
              style={styles.value}
              maxFontSizeMultiplier={1.25}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              <Text
                style={[
                  styles.currency,
                  finish.ribbon === "silver" && { color: "#E7F2FF" },
                ]}
              >
                KSh{"\u2002"}
              </Text>
              {money(amount ?? 0).slice(4)}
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
    width: 51,
    height: 33,
    justifyContent: "center",
    paddingLeft: 3,
  },
  full: {
    borderRadius: 15,
    width: "100%",
    aspectRatio: 2.42,
    minHeight: 112,
    maxHeight: 160,
    paddingVertical: 12,
    paddingHorizontal: 19,
  },
  logo: { width: 58, height: 38 },
  miniLogo: { width: 20, height: 15 },
  label: {
    fontSize: 9,
    letterSpacing: 2.35,
    fontWeight: "700",
    color: "#FFDF9B",
  },
  picker: {
    flexBasis: 129,
    flexGrow: 1,
    flexDirection: "row",
    padding: 3,
    borderRadius: 15,
  },
  choice: {
    flex: 1,
    minHeight: 39,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 12,
  },
  currency: {
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.5,
    color: "#FFE3A6",
  },
  value: {
    color: "#FFFCF3",
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
    fontSize: 26,
    letterSpacing: -0.65,
    fontFamily:
      Platform.OS === "ios"
        ? "System"
        : Platform.OS === "android"
          ? "sans-serif-medium"
          : "sans-serif",
  },
  paper: { backgroundColor: "#FFF7EA", borderRadius: 15, padding: 11 },
  note: {
    color: "#53263B",
    fontSize: 15,
    lineHeight: 20,
    textAlign: "center",
    fontStyle: "italic",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
  },
});
