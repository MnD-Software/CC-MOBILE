import { Image } from "expo-image";
import { useEffect, useRef } from "react";
import { Animated, Easing, Platform } from "react-native";
import { useScreenActive } from "@/design/useScreenActive";
import { useReducedMotion } from "@/design/useReducedMotion";

function drawing(body: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 160 160">
  <defs>
    <linearGradient id="pink" x1=".25" y1="0" x2=".75" y2="1">
      <stop stop-color="#FF90C9"/><stop offset=".48" stop-color="#FA419B"/><stop offset="1" stop-color="#CE006D"/>
    </linearGradient>
    <linearGradient id="blue" x1=".1" y1="0" x2=".8" y2="1">
      <stop stop-color="#A6EEFF"/><stop offset=".55" stop-color="#37C4F5"/><stop offset="1" stop-color="#007FBC"/>
    </linearGradient>
    <linearGradient id="vanilla" x1="0" y1="0" x2=".25" y2="1">
      <stop stop-color="#FFFDF3"/><stop offset="1" stop-color="#FFDCA5"/>
    </linearGradient>
  </defs>
  <g stroke-linecap="round" stroke-linejoin="round">
    ${body}
    <path d="M19 43Q20 32 29 31Q20 30 19 19Q18 30 9 31Q18 32 19 43" fill="#00B8EF"/>
    <path d="M139 69Q140 55 151 54Q140 53 139 39Q138 53 127 54Q138 55 139 69" fill="#FFB92D"/>
    <circle cx="132" cy="21" r="4" fill="#FF60AC"/>
  </g></svg>`;
  return { uri: "data:image/svg+xml;utf8," + encodeURIComponent(svg) };
}

const cake = `<path d="M40 61V93Q78 108 120 93V61Z" fill="#B85C38"/>
  <path d="M40 71Q80 86 120 71V79Q80 94 40 79Z" fill="#FFE3AE"/>
  <ellipse cx="80" cy="60" rx="40" ry="14" fill="#FFE8D2"/>
  <path d="M40 59Q78 83 120 59V69Q114 78 108 71T98 77V81Q92 91 86 80Q83 73 76 79T64 77Q57 70 54 77Q47 87 40 71Z" fill="#FFFAFA"/>
  <path d="M55 58Q45 46 58 43Q55 37 63 32Q61 39 70 43T70 58Z" fill="#FFFDF1"/>
  <path d="M90 58Q81 48 94 42Q90 34 102 30Q99 39 109 46Q116 58 102 60Z" fill="#FFFDF1"/>
  <path d="M79 40Q76 26 87 20" fill="none" stroke="#553042" stroke-width="4"/>
  <path d="M81 29Q64 30 65 18Q78 16 81 29" fill="#2DB27E"/>
  <circle cx="79" cy="46" r="12" fill="#DE005D"/><circle cx="75" cy="42" r="4" fill="#FF9EC1"/>`;

const art = {
  search:
    drawing(`<path d="M106 105L140 140" stroke="#A10760" stroke-width="21"/><path d="M108 103L141 136" stroke="url(#pink)" stroke-width="16"/>
<circle cx="71" cy="68" r="53" fill="#DCF6FF" stroke="url(#blue)" stroke-width="10"/>
<g transform="translate(7 18) scale(.8)">${cake}</g><path d="M35 58Q38 42 53 36" stroke="#FFF" stroke-width="6" fill="none"/>`),
  address: drawing(
    `<ellipse cx="80" cy="145" rx="36" ry="6" fill="#1C8CAF" opacity=".17"/><path d="M80 145Q27 91 27 65a53 53 0 1 1 106 0Q133 91 80 145Z" fill="url(#pink)"/><circle cx="80" cy="65" r="40" fill="#FFF2E2"/><g transform="translate(25 23) scale(.69)">${cake}</g>`,
  ),
  service:
    drawing(`<path d="M35 59H125V135H35Z" fill="url(#vanilla)"/><rect x="47" y="83" width="66" height="52" rx="5" fill="#18617E"/><g transform="translate(40 80) scale(.5)">${cake}</g>
<path d="M36 36H124L139 66q-9 18-24 0q-9 18-24 0q-9 18-24 0q-9 18-24 0q-9 18-22 0Z" fill="url(#pink)"/><path d="M57 36H72L67 66q-9 18-24 0ZM89 36H104L115 66q-9 18-24 0Z" fill="#FFE5F2"/>
<circle cx="118" cy="119" r="28" fill="url(#blue)" stroke="#FFF" stroke-width="4"/><path d="M118 102V119L130 126" stroke="white" fill="none" stroke-width="5"/>`),
  bag: drawing(`<ellipse cx="81" cy="144" rx="59" ry="6" fill="#AD0063" opacity=".13"/>
    <path d="M31 76L45 62H120L132 77L122 139H39Z" fill="#A3095A"/>
    <path d="M50 73V48C50 3 110 3 110 48V73" fill="none" stroke="#00AEEF" stroke-width="8"/>
    ${cake}
    <path d="M28 78L120 86L130 78L135 135L124 142L33 138Z" fill="#B30962"/>
    <path d="M28 78L120 85L124 142L33 138Z" fill="url(#pink)"/>
    <path d="M28 78L120 85" stroke="#FFB9D9" stroke-width="4"/>
    <path d="M47 91C48 137 105 139 103 95" fill="none" stroke="#A51960" stroke-width="8"/>
    <path d="M47 89C48 135 105 137 103 93" fill="none" stroke="white" stroke-width="5"/>
    <path d="M75 116C56 104 70 95 75 103C82 95 94 104 75 116" fill="white"/>
    <path d="M12 88l5 7m123 26 6-7m-9-39 8-2" fill="none" stroke="#00B8EF" stroke-width="5"/>`),
  saved:
    drawing(`<path d="M82 144C45 126 7 93 20 57Q39 15 80 45Q119 11 140 53C154 88 117 125 82 144Z" fill="#BD1965"/>
    <path d="M80 134C35 109 9 77 25 49Q47 17 80 48Q116 11 137 47C154 78 121 111 80 134Z" fill="url(#pink)"/>
    <path d="M38 64Q40 44 58 47" stroke="#FFD3E7" stroke-width="9" fill="none"/>
<g transform="translate(21 32) scale(.74)">${cake}</g>`),
  orders: drawing(`<g transform="rotate(-7 80 85)">
    <rect x="24" y="65" width="112" height="76" rx="13" fill="url(#blue)"/>
    <path d="M27 82H133V94H27Z" fill="#087BA5"/>
    <rect x="16" y="56" width="128" height="30" rx="9" fill="#83E6FF"/>
    <path d="M80 56C35 53 39 12 58 23Q74 28 80 56C93 9 126 18 114 39Q109 51 80 56" fill="none" stroke="#EF258D" stroke-width="11"/>
    <path d="M69 56H91V141H69Z" fill="url(#pink)"/>
<path d="M32 82h32v49l-8-5-8 5-8-5-8 5Z" fill="#FFF9ED"/><path d="M39 93h17m-17 9h17m-17 9h10" fill="none" stroke="#A8613C" stroke-width="3"/>
    <circle cx="121" cy="126" r="25" fill="#0873A3" stroke="#E8FBFF" stroke-width="5"/>
    <path d="M109 125l9 9 15-17" fill="none" stroke="#FFF" stroke-width="7"/>
  </g>`),
  designs: drawing(`<path d="M28 122L44 96L62 112Z" fill="#6291AB"/>
    <path d="M40 99L76 27Q104 24 129 73L57 117Z" fill="url(#vanilla)" stroke="#EE934B" stroke-width="4"/>
    <path d="M42 97L52 78Q75 83 81 102L58 116Z" fill="url(#pink)"/>
    <path d="M77 27L93 6L106 22L125 11L127 30L148 37L127 67Z" fill="url(#blue)"/>
    <path d="M83 28L126 69" stroke="#EF248B" stroke-width="10"/>
    <path d="M28 129Q33 147 49 134T78 134T107 134T136 134" stroke="#EF248B" stroke-width="12" fill="none"/>`),
  delivery:
    drawing(`<ellipse cx="79" cy="141" rx="69" ry="6" fill="#00769E" opacity=".12"/>
    <g fill="#36243F" stroke="#39203A" stroke-width="3"><circle cx="38" cy="122" r="17"/><circle cx="121" cy="122" r="17"/></g>
    <g fill="#D5F3FC"><circle cx="38" cy="122" r="8"/><circle cx="121" cy="122" r="8"/></g>
    <path d="M109 69L122 119" stroke="#4A2945" stroke-width="7"/>
    <path d="M15 117Q14 87 55 87L71 109H88Q103 96 99 66L117 68Q119 87 97 122H68L59 117Z" fill="url(#pink)"/>
    <path d="M31 86H69" stroke="#532542" stroke-width="10"/>
    <path d="M105 110Q123 93 139 114" fill="none" stroke="#00AEEF" stroke-width="8"/>
    <path d="M92 58H106L111 71" fill="none" stroke="#62354B" stroke-width="6"/>
    <circle cx="115" cy="69" r="9" fill="#FFE67B" stroke="#EC008C" stroke-width="4"/>
    <g transform="translate(-3 6) scale(.69)">${cake}</g>
    <path d="M18 64H87V82H18Z" fill="url(#blue)"/><path d="M49 64H56V82H49Z" fill="white"/>
    <path d="M6 94h12M9 103h5" stroke="#08AFE7" stroke-width="4"/>`),
};

export function BakeryArt({
  kind,
  size,
  delay = 0,
  pressed = false,
}: {
  kind: keyof typeof art;
  size: number;
  delay?: number;
  pressed?: boolean;
}) {
  const active = useScreenActive();
  const reduce = useReducedMotion();
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    wave.setValue(0);
    if (!active || reduce) return;
    const rise = Animated.timing(wave, {
      toValue: 1,
      delay,
      duration: 330,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    const settle = Animated.spring(wave, {
      toValue: 0,
      damping: 10,
      stiffness: 145,
      mass: 0.8,
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    const sequence = Animated.sequence([rise, settle]);
    sequence.start();
    return () => sequence.stop();
  }, [active, reduce, wave, delay, kind]);
  return (
    <Animated.View
      accessible={false}
      pointerEvents="none"
      style={{
        transform: reduce
          ? []
          : [
              { translateY: Animated.multiply(wave, -size * 0.095) },
              {
                rotate: wave.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", kind === "designs" ? "9deg" : "-7deg"],
                }),
              },
              { scale: pressed ? 0.88 : 1 },
            ],
      }}
    >
      <Image
        accessible={false}
        source={art[kind]}
        contentFit="contain"
        style={{ width: size, height: size }}
      />
    </Animated.View>
  );
}
