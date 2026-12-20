import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { Image } from "expo-image";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// Separate drawings let the paw wave independently of the chef's head and coat.
function drawing(body: string) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 184" width="600" height="552">' +
    body +
    "</svg>";
  return { uri: "data:image/svg+xml;utf8," + encodeURIComponent(svg) };
}
const coat = drawing(`
  <path d="M34 180Q40 133 78 128H120Q157 131 165 180Z" fill="#BB075D"/>
  <path d="M44 184Q42 140 87 134L111 131Q143 133 152 184Z" fill="#F32488"/>
  <path d="M74 142L98 166L128 139L114 132H91Z" fill="#FFFCED"/>
  <path d="M72 146L96 169V184" fill="none" stroke="#AF155A" stroke-width="3"/>
  <circle cx="104" cy="175" r="3.2" fill="#FFF3DF"/>
  <path d="M118 159H141V175Q129 185 118 175Z" fill="#77D4E6"/>
  <path d="M119 162H140" stroke="#FFF" stroke-width="3"/>
  <path d="M32 181Q28 169 39 165Q55 156 69 169L75 183Z" fill="#AD1752"/>
  <path d="M30 181Q24 167 36 164Q38 155 48 159Q56 154 62 163Q76 166 70 181Q51 187 30 181Z" fill="#FFBB43"/>
  <path d="M40 170L40 176M52 169V176M63 171V176" stroke="#C26727" stroke-width="3" stroke-linecap="round"/>
`);
const openEye =
  '<ellipse cx="116" cy="93" rx="8" ry="10" fill="#422536"/><circle cx="119" cy="89" r="3.2" fill="white"/>';
const face = (wink = false) => `
  <path d="M34 81Q16 60 37 49Q47 36 69 46Q88 33 106 43Q130 34 144 53Q171 58 159 86Q184 110 155 118Q161 143 132 139Q133 158 104 149L95 159L82 148Q62 161 54 139Q26 143 32 120Q7 112 26 91Z" fill="#753532"/>
  <path d="M28 75C22 55 51 39 69 55Q96 37 119 53Q160 36 162 76Q159 91 142 90Q172 123 133 130Q127 153 96 146Q51 158 51 125Q20 123 37 98Z" fill="#A95234"/>
  <circle cx="46" cy="72" r="18" fill="#FFC747"/><circle cx="46" cy="72" r="10" fill="#DE734B"/>
  <circle cx="141" cy="72" r="18" fill="#FFC747"/><circle cx="141" cy="72" r="10" fill="#DE734B"/>
  <path d="M46 90Q39 45 93 44Q142 44 142 90Q156 117 126 129Q95 148 60 128Q32 116 46 90Z" fill="#FFBF3F"/>
  <path d="M50 91Q52 54 92 55Q137 56 139 92Q147 120 112 130H73Q42 120 50 91" fill="#FFD561"/>
  <path d="M63 80Q68 73 79 77M109 77Q120 72 126 80" fill="none" stroke="#68352A" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="73" cy="93" rx="8" ry="10" fill="#422536"/>
  <circle cx="76" cy="89" r="3.2" fill="white"/>
  ${
    wink
      ? '<path d="M106 96Q115 84 126 94" fill="none" stroke="#422536" stroke-width="6" stroke-linecap="round"/>'
      : openEye
  }
  <ellipse cx="57" cy="105" rx="9" ry="5" fill="#F79064"/><ellipse cx="133" cy="105" rx="9" ry="5" fill="#F79064"/>
  <path d="M73 114Q92 124 117 113Q112 136 94 136Q80 137 73 114" fill="#672535"/>
  <path d="M83 130Q93 122 107 130Q94 140 83 130" fill="#FA6A83"/>
  <ellipse cx="81" cy="112" rx="18" ry="12" fill="#FFF0BF"/><ellipse cx="108" cy="112" rx="18" ry="12" fill="#FFF0BF"/>
  <path d="M85 105C82 99 106 99 105 105Q95 118 85 105" fill="#552A30"/>
  <path d="M79 112H80M73 116H74M110 112H111M116 116H117" stroke="#B27446" stroke-width="3" stroke-linecap="round"/>
`;
const head = drawing(`${face()}
  <path d="M52 59L51 43C24 30 44 5 70 14C78 -1 110 -2 121 14C150 5 166 32 140 44L137 60Q95 49 52 59Z" fill="#FFFDF6" stroke="#DFC6CE" stroke-width="2.7"/>
  <path d="M51 44Q92 34 141 44L137 59Q96 49 52 59Z" fill="#FFE7EE"/>
  <path d="M69 27Q65 18 72 12M119 14Q127 18 125 25" fill="none" stroke="#EAD5D6" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M93 43C86 36 79 46 93 53C107 46 100 36 93 43" fill="#EC2182"/>
`);
export function PinkSimbaPortrait({ size }: { size: number }) {
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: "#FFE1ED",
      }}
    >
      <Image
        accessible={false}
        source={head}
        contentFit="contain"
        style={{
          width: size * 1.12,
          height: size * 1.05,
          transform: [
            { translateX: size * 0.025 },
            { translateY: size * 0.055 },
          ],
        }}
      />
    </View>
  );
}
const paw = drawing(`
  <path d="M143 173Q186 175 189 135L163 130Q148 151 134 147Z" fill="#D60D70"/>
  <path d="M164 139C149 128 145 109 153 109Q159 107 165 117L160 99Q159 89 169 93L174 106L174 92Q178 84 184 92L184 108Q190 96 196 102Q201 112 191 132Q184 145 164 139" fill="#FFC748" stroke="#DE802D" stroke-width="2"/>
  <path d="M165 123Q174 112 184 120Q191 132 176 133Q164 131 165 123" fill="#F29468"/>
  <path d="M160 130L192 134L189 148L153 143Z" fill="#FFF2E2"/>
`);
const stars = drawing(`
 <path d="M13 35Q15 46 24 47Q15 48 13 59Q11 48 2 47Q11 46 13 35M177 48Q179 59 189 60Q179 61 177 73Q175 61 165 60Q175 59 177 48Z" fill="#F5AC28"/>
 <circle cx="19" cy="131" r="5" fill="#74CFD9"/><circle cx="164" cy="29" r="4" fill="#EF488C"/>
`);
// The Home shortcut uses a close-up so the expression reads at icon size.
const portrait = "translate(-12 0) scale(1.09) rotate(-6 94 96)";
const artistHead = drawing(`
  <g transform="${portrait}">
    ${face(true)}
    <g transform="rotate(14 94 46)">
      <path d="M89 21Q91 5 101 7L105 15L99 23" fill="#AE0757"/>
      <path d="M47 55C15 47 31 21 74 16C115 9 150 17 152 36Q153 48 137 51L135 60Q88 53 48 63Z" fill="#F12683" stroke="#AC0759" stroke-width="3"/>
      <path d="M43 40Q54 24 85 23" fill="none" stroke="#FF87B7" stroke-width="6" stroke-linecap="round"/>
      <path d="M46 51Q94 38 139 48L136 61Q93 54 48 64Z" fill="#B4095B"/>
      <path d="M119 30C112 21 99 34 119 44C139 31 125 21 119 30" fill="#FFF4E0"/>
    </g>
  </g>
`);
const artistEye = drawing(`
  <g transform="${portrait}">
    <ellipse cx="116" cy="93" rx="15" ry="9" fill="#FFD561"/>
    ${openEye}
  </g>
`);
const palette = drawing(`
  <path d="M125 152C123 123 159 105 182 121C200 133 198 158 180 159C166 159 180 175 160 179C143 182 127 172 125 152Z" fill="#FFF9EC" stroke="#733240" stroke-width="4"/>
  <circle cx="142" cy="153" r="8" fill="#F42182"/>
  <circle cx="154" cy="134" r="8" fill="#18BDE3"/>
  <circle cx="176" cy="137" r="8" fill="#FFAF19"/>
  <circle cx="160" cy="161" r="5" fill="#793A3C"/>
`);

const artistLayer = {
  position: "absolute" as const,
  top: 0,
  left: 0,
  width: 44,
  height: 44,
};
const artistImage = {
  accessible: false,
  contentFit: "contain" as const,
  transition: 0,
  style: artistLayer,
};

export function PinkSimbaArtist({
  animate = true,
  pressed = false,
}: {
  animate?: boolean;
  pressed?: boolean;
}) {
  const reduced = useReducedMotion();
  const active = useScreenActive();
  const pose = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    pose.setValue(0);
    if (!active || reduced || !animate || pressed) return;
    const beat = (toValue: number, duration: number) =>
      Animated.timing(pose, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    // A small dip, a wink at the top of the lift, then a long quiet pause.
    const greeting = Animated.loop(
      Animated.sequence([
        Animated.delay(620),
        beat(-0.18, 150),
        beat(1, 290),
        Animated.delay(170),
        beat(0, 390),
        Animated.delay(3380),
      ]),
    );
    greeting.start();
    return () => greeting.stop();
  }, [active, animate, pressed, reduced, pose]);

  const still = reduced || !active || !animate || pressed;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 44,
        height: 44,
        transform: [{ scale: pressed && !reduced ? 0.92 : 1 }],
      }}
    >
      <Animated.View
        style={[
          artistLayer,
          {
            transform: [
              {
                translateY: pose.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -2],
                }),
              },
              {
                rotate: pose.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", "-8deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Image {...artistImage} source={artistHead} />
        <Animated.View
          style={[
            artistLayer,
            {
              opacity: still
                ? 0
                : pose.interpolate({
                    inputRange: [0.58, 0.85],
                    outputRange: [1, 0],
                    extrapolate: "clamp",
                  }),
            },
          ]}
        >
          <Image {...artistImage} source={artistEye} />
        </Animated.View>
      </Animated.View>
      <Animated.View
        style={[
          artistLayer,
          {
            transformOrigin: "80% 80%",
            transform: [
              {
                translateY: pose.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: [0, 0, -3],
                }),
              },
              {
                rotate: pose.interpolate({
                  inputRange: [0, 0.4, 1],
                  outputRange: ["0deg", "-5deg", "13deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Image {...artistImage} source={palette} />
      </Animated.View>
    </View>
  );
}

export function PinkSimba({
  size = 112,
  animate = true,
}: {
  size?: number;
  animate?: boolean;
}) {
  const reduced = useReducedMotion();
  const active = useScreenActive();
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    wave.setValue(0);
    if (!active || reduced || !animate) return;
    const beat = (toValue: number, duration: number) =>
      Animated.timing(wave, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    // A short double wave, then hold the resting pose until the next greeting.
    const greeting = Animated.loop(
      Animated.sequence([
        Animated.delay(280),
        beat(1, 360),
        beat(0.22, 280),
        beat(1, 300),
        beat(0, 560),
        Animated.delay(3220),
      ]),
    );
    greeting.start();
    return () => greeting.stop();
  }, [active, reduced, animate, wave]);
  const layer = {
    position: "absolute" as const,
    width: size,
    height: size * 0.92,
    left: 0,
    top: 0,
  };
  const tween = (outputRange: number[]) =>
    wave.interpolate({ inputRange: [0, 1], outputRange });
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size * 0.92 }}
    >
      <Animated.View
        style={[layer, { transform: [{ scale: tween([0.96, 1.04]) }] }]}
      >
        <Image accessible={false} source={stars} style={layer} />
      </Animated.View>
      <Image accessible={false} source={coat} style={layer} />
      <Animated.View
        style={[
          layer,
          {
            transform: [
              { translateY: tween([0, -size * 0.025]) },
              {
                rotate: wave.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["-3deg", "4deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Image accessible={false} source={head} style={layer} />
      </Animated.View>
      <Animated.View
        style={[
          layer,
          {
            transformOrigin: "80% 82%",
            transform: [
              {
                rotate: wave.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["-6deg", "12deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Image accessible={false} source={paw} style={layer} />
      </Animated.View>
    </View>
  );
}
