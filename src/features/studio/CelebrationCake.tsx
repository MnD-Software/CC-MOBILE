import { svgUri } from "../../components/ui/svg-uri";
import { Image } from "expo-image";

// Keep the topper, candles and stand together as the card changes width.
const illustration = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="480" viewBox="0 0 180 160">
  <defs>
    <linearGradient id="berry" x1="0" x2="1" y1="0" y2=".1">
      <stop stop-color="#DE497B"/><stop offset=".34" stop-color="#FF84A0"/><stop offset=".72" stop-color="#F86C93"/><stop offset="1" stop-color="#D13D79"/>
    </linearGradient>
    <linearGradient id="cream" x2="1" y2=".15">
      <stop stop-color="#FFE3B1"/><stop offset=".4" stop-color="#FFF7DD"/><stop offset="1" stop-color="#FFC588"/>
    </linearGradient>
  </defs>
  <circle cx="94" cy="76" r="66" fill="#FFFAE9" opacity=".79"/>
  <path d="M14 125q6-14 16-10 4-17 18-14l88-6q13-3 15 13 13-4 17 12" fill="#fff" opacity=".84"/>
  <g fill="none" stroke-linecap="round">
    <path d="M22 22q14-5 12 5t-7 3q0-7 11-5l6 2M151 86q-5-9 4-12t5 4q-5 4-5-6t10-13" stroke="#A789CF" stroke-width="2.6"/>
    <path d="M24 83l-6-5m123-60 4-6m-1 106 6-4M53 13l-4-5" stroke="#ED517E" stroke-width="3.5"/>
    <path d="M40 46l5 3m101-7 5-5M28 97l-2 6m132-3 4 2" stroke="#47ACA9" stroke-width="3.5"/>
  </g>
  <g fill="#F6AF32">
    <path d="M15 48q1 9 8 10-7 1-8 10-2-9-9-10 8-1 9-10M162 17q2 8 8 9-7 1-8 9-2-8-8-9 7-1 8-9M41 121q2 7 7 8-6 1-7 8-2-7-7-8 6-2 7-8"/>
    <circle cx="117" cy="10" r="2"/><circle cx="37" cy="72" r="2.5"/><circle cx="146" cy="132" r="2.5"/>
  </g>
  <ellipse cx="92" cy="149" rx="53" ry="5.5" fill="#D3858F" opacity=".25"/>
  <path d="M79 125h26q-7 13 10 18v4q-24 6-46 0v-4q17-5 10-18" fill="#368A92"/>
  <path d="M82 129h19q-3 11 13 14-19 5-44 0 16-3 12-14" fill="#8BD9CF"/>
  <path d="M31 116v5c0 16 122 16 122 0v-5" fill="#418D99"/>
  <ellipse cx="92" cy="116" rx="61" ry="12" fill="#ACEEE0"/>
  <ellipse cx="92" cy="116" rx="54" ry="9" fill="#5EBCB8"/>
  <path d="M42 84h100v29c0 15-100 15-100 0Z" fill="url(#berry)"/>
  <ellipse cx="92" cy="84" rx="50" ry="10" fill="#FFC1C6"/>
  <path d="M42 84c2 12 98 12 100 0v6q-5 4-7 0-10 15-24 5-18 15-38 0-13 10-24-5-4 4-7 0Z" fill="#FFF2D4"/>
  <path d="M48 95q10 16 25 5 19 16 38 0 14 11 25-5" stroke="#FFBDC6" stroke-width="2" fill="none"/>
  <path d="M44 112c3 14 93 14 96 0" fill="none" stroke="#FFF3D9" stroke-linecap="round" stroke-width="7" stroke-dasharray=".4 6"/>
  <g fill="#BE1854"><circle cx="49" cy="91" r="3.4"/><circle cx="73" cy="96" r="3.4"/><circle cx="111" cy="96" r="3.4"/><circle cx="135" cy="91" r="3.4"/></g>
  <path d="M58 50h68v29c0 12-68 12-68 0Z" fill="url(#cream)"/>
  <path d="M58 50c0-12 68-12 68 0v10q-4 6-7 0t-6 1v4q-4 7-7 0v-3q-1-5-6-2-6 3-9-1-4-3-8 1-10 4-13-1-4-4-5 2v3q-4 5-7-1Z" fill="#F36D8E"/>
  <ellipse cx="92" cy="49" rx="34" ry="7.5" fill="#FFA6B3"/>
  <path d="M60 80c2 9 62 9 64 0" stroke="#FFF6E5" stroke-width="6" stroke-dasharray=".5 5" stroke-linecap="round" fill="none"/>
  <g fill="#E9887C"><ellipse cx="75" cy="74" rx="5" ry="2.6"/><ellipse cx="109" cy="74" rx="5" ry="2.6"/></g>
  <path d="M75 70q3-6 7 0m20 0q3-6 7 0m-22 2q5 8 10 0" stroke="#623143" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <g fill="none" stroke-width="5.5">
    <path d="M68 45a24 24 0 0 1 48 0" stroke="#E94271"/>
    <path d="M73 45a19 19 0 0 1 38 0" stroke="#FFAB36"/>
    <path d="M78 45a14 14 0 0 1 28 0" stroke="#F7DE79"/>
    <path d="M83 45a9 9 0 0 1 18 0" stroke="#48B3B4"/>
  </g>
  <path d="M64 49q-7-4 0-8 5-9 12-1 9-1 10 8-7 5-22 1M100 49q-2-8 7-8 6-10 13 0 8 1 5 7-9 6-25 1" fill="#FFFAF1"/>
  <g transform="rotate(-9 51 82)">
    <rect x="48" y="60" width="6" height="23" rx="2" fill="#46A8B9"/>
    <path d="M48 67l6-4m-6 11 6-4m-6 11 6-4" stroke="#E4FFF4" stroke-width="2.5"/>
    <path d="M51 59q-8-3 1-14 7 13-1 14" fill="#FF902E"/><path d="M51 59q-4-2 0-8 4 6 0 8" fill="#FFEE86"/>
  </g>
  <g transform="rotate(8 133 82)">
    <rect x="130" y="60" width="6" height="23" rx="2" fill="#A580C0"/>
    <path d="M130 67l6-4m-6 11 6-4m-6 11 6-4" stroke="#FFF1F9" stroke-width="2.5"/>
    <path d="M133 59q-8-3 0-14 8 13 0 14" fill="#FF902E"/><path d="M133 59q-4-2 0-8 4 6 0 8" fill="#FFEE86"/>
  </g>
</svg>`;
const source = {
  uri: svgUri(illustration),
};

export function CelebrationCake() {
  return (
    <Image
      source={source}
      accessible={false}
      contentFit="contain"
      style={{
        position: "absolute",
        right: 0,
        width: "54%",
        height: "100%",
        top: 0,
      }}
    />
  );
}
