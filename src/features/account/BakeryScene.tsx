import { svgUri } from "../../components/ui/svg-uri";
import { View } from "react-native";
import { Image } from "expo-image";

// A fixed viewBox keeps the awning, display cakes and skyline aligned on small phones.
const windows = Array.from(
  { length: 5 },
  (_, i) =>
    '<path d="M0 ' +
    i * 8 +
    'h42" stroke="#fff" stroke-width="3" stroke-dasharray="4 3"/>',
).join("");
const awning = Array.from(
  { length: 13 },
  (_, i) =>
    '<path d="M' +
    (212 + i * 12) +
    " 49h12l" +
    (i - 5) +
    ' 19v4a6.5 6.5 0 0 1-13 0v-4Z" fill="' +
    (i % 2 ? "#FFF6E9" : "#C82C72") +
    '"/>',
).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="284" viewBox="0 0 430 142">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#E0F2F8"/><stop offset=".8" stop-color="#FFF0E7"/></linearGradient>
    <linearGradient id="glass" x2=".7" y2="1"><stop stop-color="#60374D"/><stop offset="1" stop-color="#A65F74"/></linearGradient>
  </defs>
  <rect width="430" height="142" fill="url(#sky)"/>
  <circle cx="160" cy="45" r="23" fill="#FFF9DC"/>
  <path d="M-5 62h34q7-16 22-8 9-14 23-2 11-4 15 10h21M114 27h12q4-11 15-8 8-13 22 0 11-3 16 8h9" fill="#fff" opacity=".82"/>
  <path d="M0 118V72h22V55h24v41h10V70h40v21h21V58h23v16h24V61h28v22h37v38M356 120V57h27V40h31v20h18v60" fill="#D6C9D7"/>
  <path d="M0 117V89h86V78h19v20h28V85h24v-9h19v12h43v34M370 123V74h23V63h37v60" fill="#B9B6CC"/>
  <g opacity=".45" transform="translate(60 76)">${windows}</g><g opacity=".45" transform="translate(388 70)">${windows}</g>
  <g fill="#A99DB4"><path d="M108 106V48h16v58M101 40h30l-3 9h-24zM104 36h24v3h-24zM115 22h2v15h-2z"/><ellipse cx="116" cy="35" rx="15" ry="2"/></g>
  <path d="M111 52v40m5-40v40m5-40v40" stroke="#E8D8DE" stroke-width="2"/>
  <path d="M0 117h430v25H0" fill="#E4B6B3"/><path d="M0 122h430v20H0" fill="#F5DAD0"/>
  <path d="M0 134h430m-309-12-16 20m100-20-7 20m101-20 9 20m89-20 17 20" stroke="#EBC2BF" fill="none"/>
  <ellipse cx="282" cy="124" rx="123" ry="5" fill="#B6687C" opacity=".23"/>
  <path d="M205 120V24h171v96" fill="#D87590"/><path d="M211 120V24h159v96" fill="#FFE1DA"/>
  <path d="M201 20h179v6H201zM205 28h171v3H205z" fill="#B93267"/>
  <rect x="218" y="63" width="144" height="54" fill="url(#glass)"/>
  <path d="M220 102h140v4H220zM218 111h144v6H218z" fill="#F6A592"/>
  <path d="M221 81l17 19m-11-19 10 11m84-11 14 15m-8-15 6 7" fill="none" stroke="#fff" stroke-width="2" opacity=".26"/>
  <path d="M269 70h4v50h-4zm34 0h4v50h-4zM273 113h30v7h-30z" fill="#F6B3B3"/>
  <path d="M278 74h20v36h-20z" fill="#70465B" stroke="#D79099" stroke-width="2"/>
  <path d="M294 94v7" stroke="#FFD28E" stroke-width="2.5" stroke-linecap="round"/>
  <g fill="#FFE5A9"><circle cx="242" cy="82" r="3"/><circle cx="334" cy="82" r="3"/></g>
  <path d="M232 101v-7q0-3 4-3h12q4 0 4 3v7M321 101V90h20v11" fill="#FFB6C2"/>
  <path d="M232 94q2 3 5 0t5 0 5 0 5 0m69-2q3 3 5 0t5 0 5 0 5 0" fill="none" stroke="#FFF9DE" stroke-width="3"/>
  <path d="M229 101h26m63 0h26" stroke="#FFF2DC" stroke-width="2"/>
  <g fill="#E13A69"><circle cx="240" cy="89" r="2.6"/><circle cx="246" cy="90" r="2"/><circle cx="331" cy="88" r="2.5"/></g>
  <rect x="204" y="63" width="172" height="15" fill="#40223C" opacity=".18"/>${awning}
  <path d="M207 68h168" stroke="#7F214B" opacity=".24"/>
  <path d="M209 49h162" stroke="#A52156" stroke-width="3"/>
  <g fill="#993762"><rect x="209" y="116" width="57" height="5"/><rect x="310" y="116" width="62" height="5"/></g>
  <g fill="none" stroke="#744753" stroke-width="3"><path d="M49 120V52m0 38L31 68m18 10 21-26M397 120V79m0 27-14-17m14 5 16-19"/></g>
  <g fill="#9984B2"><ellipse cx="45" cy="55" rx="43" ry="24"/><circle cx="16" cy="65" r="21"/><circle cx="66" cy="65" r="20"/><ellipse cx="399" cy="72" rx="24" ry="16"/></g>
  <g fill="#C6ADD7"><circle cx="17" cy="48" r="23"/><circle cx="44" cy="38" r="24"/><circle cx="69" cy="42" r="18"/><circle cx="30" cy="57" r="17"/><circle cx="409" cy="65" r="16"/><circle cx="389" cy="63" r="12"/></g>
  <g fill="#F5D6ED"><circle cx="18" cy="42" r="5"/><circle cx="48" cy="22" r="4"/><circle cx="58" cy="28" r="3"/><circle cx="76" cy="47" r="4"/><circle cx="36" cy="63" r="3"/><circle cx="410" cy="58" r="3"/></g>
  <path d="M0 120v-11q9-18 21-6 12-19 24 0 14-8 21 17M121 120q-1-12 13-12 16-23 29 1 12-4 14 11m207 0q5-21 20-12 8-22 26-9v21" fill="#698D80"/>
  <g fill="#476D68"><ellipse cx="193" cy="99" rx="10" ry="16"/><ellipse cx="373" cy="101" rx="8" ry="14"/></g>
  <path d="M183 109h20l-3 13h-14zm182 0h16l-3 13h-10z" fill="#C94F69"/>
  <path d="M169 120V71m-5 0h10l2-12h-14z" fill="#FFF1BA" stroke="#69405A" stroke-width="2.5"/><path d="M161 58l8-7 8 7" fill="#69405A"/>
</svg>`;
const storefront = {
  uri: svgUri(svg),
};

export function BakeryScene() {
  return (
    <View
      pointerEvents="none"
      style={{
        width: "100%",
        aspectRatio: 430 / 142,
        backgroundColor: "#FBE9EB",
        borderRadius: 22,
        overflow: "hidden",
      }}
    >
      <Image
        accessible={false}
        source={storefront}
        contentFit="contain"
        style={{ width: "100%", height: "100%" }}
      />
      <Image
        accessible={false}
        source={require("../../../assets/cake-city-logo.png")}
        contentFit="contain"
        style={{
          position: "absolute",
          left: "59%",
          top: "21%",
          width: "17%",
          height: "13%",
        }}
      />
    </View>
  );
}
