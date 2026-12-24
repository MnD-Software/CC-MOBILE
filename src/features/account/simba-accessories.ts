import { svgUri } from "../../components/ui/svg-uri";

// Transparent costume layers registered to the 448 ? 448 chef portrait.
// Keep the eyes, forelock and smile in the same place at every icon size.
function layer(drawing: string, height = 448) {
  return {
    uri: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="448" height="${height}" viewBox="0 0 448 ${height}">
    <defs>
      <linearGradient id="berry" x2="0%" y2="100%"><stop stop-color="#ff6599"/><stop offset=".43" stop-color="#ef1471"/><stop offset="1" stop-color="#950453"/></linearGradient>
      <linearGradient id="gold" x2="0%" y2="100%"><stop stop-color="#fff7ab"/><stop offset=".4" stop-color="#ffdb25"/><stop offset="1" stop-color="#e78505"/></linearGradient>
      <linearGradient id="ink" x2="100%" y2="60%"><stop stop-color="#765277"/><stop offset=".5" stop-color="#34203d"/><stop offset="1" stop-color="#20132c"/></linearGradient>
    </defs>${drawing}</svg>`),
  };
}

// The golden curl replaces the top of the chef hat for other costumes.
const curl = `
  <path d="M80 105Q83 76 118 61Q106 101 157 100Q221 65 286 91L332 136L313 145Q238 110 150 124Q91 140 80 105" fill="#ffc900" stroke="#823307" stroke-width="4"/>
  <path d="M82 104Q84 119 106 128Q148 142 186 107Q141 124 119 101Z" fill="#ffae00"/>
  <path d="M86 100Q91 80 111 70Q98 102 128 108Q94 106 86 100" fill="#fff276"/>`;

const palette = `
  <g transform="rotate(12 348 351)" stroke="#652735" stroke-width="8" stroke-linejoin="round">
    <path fill="#fff4d7" d="M284 388C247 343 284 271 350 269C417 266 454 338 427 380C409 405 374 370 366 399C358 435 312 422 284 388Z"/>
    <circle fill="#d89365" cx="340" cy="370" r="12" stroke-width="5"/>
    <g stroke="none">
      <circle fill="#e40063" cx="299" cy="337" r="15"/><circle fill="#ffb100" cx="330" cy="305" r="15"/>
      <circle fill="#00adcb" cx="372" cy="305" r="15"/><circle fill="#7040ac" cx="405" cy="340" r="14"/>
    </g>
  </g>`;

export const costumes = {
  artist:
    layer(`${curl}<g stroke="#781039" stroke-width="7" stroke-linejoin="round">
    <path d="M190 41Q172 0 208 6Q225 9 216 39" fill="url(#berry)"/>
    <path d="M123 92C96 54 184 20 247 23Q351 21 373 103Q383 140 327 143C254 101 178 127 123 92Z" fill="url(#berry)"/>
    <path d="M135 88Q226 66 331 125L319 146Q237 107 142 110Z" fill="#aa0048"/>
    <path d="M155 59Q203 32 261 43" stroke="#ffa5c4" stroke-linecap="round" fill="none" stroke-width="10"/>
    <path d="M303 92C268 59 309 53 310 72C328 53 346 88 303 92" fill="#fff0ba" stroke="none"/>
  </g>${palette}`),
  care: layer(`<defs>
    <linearGradient id="teal" x2="80%" y2="100%"><stop stop-color="#b9ffff"/><stop offset=".42" stop-color="#17d7f0"/><stop offset="1" stop-color="#00749f"/></linearGradient>
    <linearGradient id="steel" x2="100%" y2="0%"><stop stop-color="#627888"/><stop offset=".46" stop-color="#ffffff"/><stop offset="1" stop-color="#78baca"/></linearGradient>
    </defs>
    <path d="M53 224C-1 -28 452 -28 395 224" stroke="#20122a" fill="none" stroke-width="44"/>
    <path d="M51 203C18 -27 433 -27 397 203" stroke="url(#teal)" fill="none" stroke-width="25"/>
    <path d="M70 114Q125 10 271 35" stroke="#f4ffff" fill="none" stroke-linecap="round" stroke-width="7"/>
    <path d="M47 159L52 209M402 159L396 209" stroke="url(#steel)" stroke-width="19"/>
    <g stroke="#221632" stroke-width="7">
    <rect x="57" y="173" width="53" height="144" rx="25" fill="url(#ink)"/>
    <rect x="338" y="173" width="53" height="144" rx="25" fill="url(#ink)"/>
    <rect x="15" y="184" width="66" height="117" rx="31" fill="url(#teal)"/>
    <rect x="367" y="184" width="66" height="117" rx="31" fill="url(#teal)"/>
    <rect x="24" y="201" width="41" height="81" rx="20" fill="url(#berry)"/>
    <rect x="383" y="201" width="41" height="81" rx="20" fill="url(#berry)"/>
    </g>
    <path d="M33 228Q33 214 42 214M393 228Q393 214 402 214" stroke="#ffd9ed" stroke-linecap="round" fill="none" stroke-width="7"/>
    <path d="M404 257Q413 375 277 358" fill="none" stroke="#22162f" stroke-linecap="round" stroke-width="22"/>
    <path d="M404 257Q413 375 277 358" fill="none" stroke="url(#steel)" stroke-linecap="round" stroke-width="9"/>
    <circle cx="404" cy="257" r="13" fill="#7effff" stroke="#231530" stroke-width="6"/>
    <g transform="rotate(8 271 353)">
      <rect x="230" y="330" width="85" height="47" rx="23" stroke="#211128" stroke-width="7" fill="url(#ink)"/>
      <path d="M283 335V372" stroke="#38d8ed" stroke-width="9"/>
      <path d="M246 347H262" stroke="#facee9" stroke-width="6" stroke-linecap="round"/>
    </g>`),
  rewards:
    layer(`${curl}<g stroke="#80330b" stroke-width="8" stroke-linejoin="round">
    <path d="M132 107L114 26L189 66L238 7L279 70L360 41L324 141Q217 99 132 107Z" fill="url(#gold)"/>
    <path d="M133 90Q229 78 332 125L324 146Q215 106 136 111Z" fill="#ffb408"/>
    <path d="M234 44L255 73L230 94L210 67Z" fill="url(#berry)" stroke-width="5"/>
    <path d="M232 55L223 67" stroke="white" stroke-width="6" stroke-linecap="round"/>
  </g>
  <g transform="rotate(10 357 358)" stroke="#77213b" stroke-width="7" stroke-linejoin="round">
    <path d="M351 322C272 313 318 246 354 307C381 244 437 311 351 322Z" fill="url(#gold)"/>
    <rect x="293" y="331" width="127" height="93" rx="13" fill="#00b4d4"/>
    <rect x="282" y="311" width="147" height="36" rx="9" fill="#6be5f2"/>
    <path d="M344 312H370V423H344Z" stroke="none" fill="#ffda32"/>
  </g>`),
};

// Four rounded toes fold over the lip. The cuff and contact shadow stay
// planted while the separate portrait nods.
const paw = `
  <ellipse cx="79" cy="76" rx="68" ry="19" fill="#4c180a" opacity=".26"/>
  <path d="M25 51Q23 25 40 11L51 17L62 5L71 11Q106 -3 127 33L133 53Z" stroke="#6e2705" stroke-width="5" fill="#ed9000"/>
  <path d="M16 39Q24 25 44 28Q55 14 76 21Q94 13 112 27Q135 24 146 48C158 78 137 91 118 80Q103 99 81 86Q60 100 41 82C12 95 -4 60 16 39Z" fill="url(#gold)" stroke="#632609" stroke-linejoin="round" stroke-width="6"/>
  <path d="M12 60Q27 80 40 66Q57 87 79 71Q102 85 116 65Q136 77 146 56Q144 87 117 77Q100 95 81 82Q58 95 40 77Q17 89 12 60Z" fill="#d67100"/>
  <path d="M41 81Q33 71 39 53M81 86Q73 76 78 51M118 80Q126 68 116 51" fill="none" stroke="#873503" stroke-width="5" stroke-linecap="round"/>
  <path d="M19 49Q23 37 33 38M47 41Q52 28 68 30M86 33Q99 26 108 38M126 39Q134 39 138 49" fill="none" stroke="#fffac2" stroke-width="7" stroke-linecap="round"/>
  <path d="M26 30L39 26L48 27M111 27Q122 24 133 33" fill="none" stroke="#743106" stroke-width="4" stroke-linecap="round"/>`;
export const paws = layer(
  `<g transform="translate(14 0)">${paw}</g><g transform="translate(434 0) scale(-1 1)">${paw}</g>`,
  100,
);
