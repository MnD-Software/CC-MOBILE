import { svgUri } from "../../components/ui/svg-uri";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Image } from "expo-image";
import { authArtwork } from "../auth/authArtwork";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// One logical point per pixel. The pet fits into the existing profile gap.
const W = 26,
  H = 18;
const palette: Record<string, string> = {
  k: "#422237",
  m: "#9B4229",
  c: "#C7612C",
  g: "#FFAC32",
  y: "#FFD15B",
  p: "#E90972",
  h: "#FF7EB8",
  w: "#FFF2CA",
  b: "#211527",
};
const head = [
  "....kkkkk.....",
  "..kkccccckk...",
  ".kcckkkkccck..",
  "kcmkggggkkcck.",
  "kmkgypgyyykkk.",
  "kmkgpgyyyyygk.",
  "kcmkgyyyywbgyk",
  ".kcmkgyyybbggk",
  "kmmckgyyhwwwbb",
  ".kmmckggwwwwk.",
  "..kmmckggwwk..",
  "...kkmmkkkk...",
  ".....kk.......",
];
const body = [
  "...kkkkkkk...",
  ".kkgyyygggkk.",
  "kgyyyyyyygggk",
  "kgyyyyyyggggk",
  "kgggggwwwgggk",
  ".kkkkkkkkkkk.",
];
const scarf = ["pp..ppppp", "hpppphhhhp", "...ppppppp"];
// Horizontal paw offset and lift. A planted paw moves back by the same
// distance the body travels in one frame, keeping it on the card edge.
type Step = [number, number];
const walk: Step[] = [
  [4, 0],
  [2, 0],
  [0, 0],
  [-2, 0],
  [-4, 0],
  [-2, 1],
  [0, 2],
  [3, 1],
];
const run: Step[] = [
  [4, 0],
  [0, 0],
  [-4, 0],
  [-5, 2],
  [0, 3],
  [5, 2],
];
const closed = [...head];
closed[6] = "kcmkgyyyyyyygk";
closed[7] = ".kcmkgyyybbbkk";
const still = 0,
  blink = 1,
  crouch = 2,
  sleep = 3,
  breathe = 4,
  walking = 5;
const running = walking + walk.length;
const grab = running + run.length;
const scramble = grab + 1;
const frameCount = scramble + 1;

function sheet(royal = false) {
  const paths = new Map<string, string>();
  for (let frame = 0; frame < frameCount; frame++) {
    const pixels = Array.from({ length: H }, () => Array<string>(W).fill("."));
    const draw = (x: number, y: number, lines: string[]) =>
      lines.forEach((line, j) => {
        [...line].forEach((c, i) => {
          if (c !== ".") pixels[y + j][x + i] = c;
        });
      });
    if (frame === grab || frame === scramble) {
      // Forepaws reach back for the rim while the hind legs kick.
      const kick = frame === scramble;
      draw(5, 9, body);
      draw(4, kick ? 11 : 14, ["kyyykk", ".kkkk."]);
      draw(10, kick ? 15 : 12, ["kgggk", ".kkkk"]);
      draw(6, 9, scarf);
      draw(11, 1, head);
      draw(13, 0, ["g..y..g", "gygygyg", "gyypyyg", ".ggggg."]);
      draw(0, kick ? 4 : 6, [
        "kkk.........",
        "kyykkkkk....",
        "kyyyggggkkk.",
        ".kkkkkgggggk",
        "......kkkkk.",
      ]);
      draw(3, kick ? 8 : 10, [
        "kkk.......",
        "kyykkkkkk.",
        "kyyyyggggk",
        ".kkkkkkkk.",
      ]);
    } else if (frame === sleep || frame === breathe) {
      // Curl the tail over the tucked paws and lift only the back with each breath.
      draw(3, frame === breathe ? 9 : 10, body);
      draw(2, 13, [
        "kkgggggggppppkk",
        "kgkkggggppppppk",
        "kghppkkkkggggkk",
        ".kppppgggyyyykk",
        "..kkkkkkkkkkkk.",
      ]);
      draw(11, 5, closed);
      draw(15, 16, ["kyyykkyyyk", ".kkkk.kkkk"]);
    } else {
      const fast = frame >= running;
      const gait = fast ? run : walk;
      const tick = frame < walking ? 0 : frame - (fast ? running : walking);
      const dip = frame === crouch ? 2 : 0;
      const lift = fast
        ? [0, 0, 1, 1, 0, 1][tick]
        : frame >= walking && tick % 4 === 2
          ? 1
          : 0;
      const y = 9 + dip - lift;
      const tail = tick < 2 ? 0 : 1;
      draw(0, y - 4 + tail, [
        ".kk....",
        "kppk...",
        "khpk...",
        ".kkgk..",
        "...kgkk",
        "....kkk",
      ]);
      // Far legs first. The hind pair leads the front pair in a gallop.
      for (const [hip, phase, far] of [
        [8, fast ? 3 : 4, 1],
        [16, fast ? 1 : 2, 1],
        [8, fast ? 4 : 0, 0],
        [16, fast ? 0 : 6, 0],
      ]) {
        const [dx, up] =
          frame < walking
            ? [far ? -1 : 1, 0]
            : gait[(tick + phase) % gait.length];
        const foot = hip + dx,
          floor = 17 - up;
        const joint = y + 3;
        for (let row = joint; row < floor; row++) {
          const x = Math.round(hip + (dx * (row - joint)) / (floor - joint));
          draw(x - 2, row, [far ? "kcck" : "kggk"]);
        }
        draw(
          foot - 2,
          floor - 1,
          far ? ["kgggk", ".kkkk"] : ["kyyyk", ".kkkk"],
        );
      }
      draw(5, y, body);
      draw(9, y + 2, scarf);
      draw(12, y - 8, frame === blink || frame === crouch ? closed : head);
      if (royal && frame !== crouch) {
        draw(14, 0, ["g..y..g", "gygygyg", "gyypyyg", ".ggggg."]);
      }
    }
    pixels.forEach((row, y) => {
      for (let x = 0; x < W; ) {
        const color = row[x];
        let end = x + 1;
        while (end < W && row[end] === color) end++;
        if (color !== ".") {
          paths.set(
            color,
            (paths.get(color) ?? "") +
              `M${frame * W + x} ${y}h${end - x}v1H${frame * W + x}Z`,
          );
        }
        x = end;
      }
    });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * frameCount * 4}" height="${H * 4}" viewBox="0 0 ${W * frameCount} ${H}" shape-rendering="crispEdges">${Array.from(paths, ([color, path]) => `<path fill="${palette[color]}" d="${path}"/>`).join("")}</svg>`;
  return { uri: svgUri(svg) };
}
export const sprites = sheet();
const royalSprites = sheet(true);

// One native clock drives position, direction and sprite. Mirroring happens
// only at a complete stop, while the paws are together.
function choreography(distance: number, royal: boolean, welcome: boolean) {
  const travel = { inputRange: [0], outputRange: [0] };
  const frames = { inputRange: [0], outputRange: [welcome ? -sleep * W : 0] };
  const facing = { inputRange: [0], outputRange: [1] };
  const tumble = { inputRange: [0], outputRange: [0] };
  let time = 0,
    x = 0,
    direction = 1;
  function pose(frame: number, duration: number) {
    if (-frame * W !== frames.outputRange[frames.outputRange.length - 1]) {
      frames.inputRange.push(time - 0.01, time);
      frames.outputRange.push(
        frames.outputRange[frames.outputRange.length - 1],
        -frame * W,
      );
    }
    time += duration;
  }
  function turn() {
    pose(still, 300);
    pose(blink, 140);
    facing.inputRange.push(time - 0.01, time);
    facing.outputRange.push(direction, -direction);
    direction *= -1;
    pose(still, 300);
  }
  function move(target: number, fast = false) {
    const length = Math.abs(target - x);
    if (!length) return;
    if (travel.inputRange[travel.inputRange.length - 1] !== time) {
      travel.inputRange.push(time);
      travel.outputRange.push(x);
    }
    const gait = fast ? run : walk;
    const cycles = Math.max(1, Math.round(length / (fast ? 24 : 16)));
    // Fit whole strides to the measured edge. Keep paw travel in sync on
    // narrower screens by adjusting frame time with the actual stride.
    const frameTime =
      (length * (fast ? 12 : royal ? 50 : 44)) / (cycles * gait.length);
    for (let i = 0; i < cycles * gait.length; i++) {
      pose((fast ? running : walking) + (i % gait.length), frameTime);
    }
    x = target;
    travel.inputRange.push(time);
    travel.outputRange.push(x);
  }
  function nap() {
    pose(still, 340);
    pose(crouch, 240);
    for (let i = 0; i < (royal ? 5 : 3); i++) {
      pose(sleep, 880);
      pose(breathe, 750);
    }
    pose(crouch, 250);
    pose(blink, 140);
    pose(still, 200);
  }
  if (welcome) {
    pose(sleep, 1100);
    pose(breathe, 850);
    pose(sleep, 700);
    pose(crouch, 260);
    pose(blink, 160);
  }
  pose(still, 550);
  // Mirror the entire routine so the loop never teleports a sleeping lion.
  for (const end of [distance, 0]) {
    const start = distance - end;
    if (welcome) {
      move(end);
      if (end === distance) nap();
    } else if (royal) {
      const fraction = 0.25 + Math.random() * 0.6;
      move(Math.round(start + direction * distance * fraction));
      nap();
      move(end);
      if (end === distance && distance > 0) {
        // Slide around the rounded rim, catch it twice, then lose the grip.
        pose(still, 380);
        const beat = (
          frame: number,
          duration: number,
          dx: number,
          dy: number,
        ) => {
          if (tumble.inputRange.at(-1) !== time) {
            tumble.inputRange.push(time);
            tumble.outputRange.push(0);
            travel.inputRange.push(time);
            travel.outputRange.push(x);
          }
          pose(frame, duration);
          tumble.inputRange.push(time);
          tumble.outputRange.push(dy);
          travel.inputRange.push(time);
          travel.outputRange.push(end + dx);
        };
        beat(crouch, 160, 9, 1);
        beat(walking + 4, 170, 20, 6);
        beat(grab, 145, 25, 13);
        beat(scramble, 150, 21, 9);
        beat(grab, 155, 26, 15);
        beat(scramble, 125, 23, 11);
        beat(grab, 145, 28, 20);
        beat(blink, 220, 30, 50);
        beat(still, 1000, 0, 50);
        beat(crouch, 180, 0, -4);
        beat(still, 145, 0, 0);
      }
    } else {
      move(end);
      turn();
      move(start);
      turn();
      move(start + direction * Math.min(48, Math.round(distance / 3)));
      move(end, true);
      nap();
    }
    turn();
  }
  travel.inputRange.push(time);
  travel.outputRange.push(0);
  facing.inputRange.push(time);
  facing.outputRange.push(direction);
  tumble.inputRange.push(time);
  tumble.outputRange.push(0);
  return { duration: time, travel, frames, facing, tumble };
}

export function PixelSimba({
  animate,
  royal = false,
  welcome = false,
}: {
  animate: boolean;
  royal?: boolean;
  welcome?: boolean;
}) {
  const active = useScreenActive(royal);
  const reduced = useReducedMotion();
  const [distance, setDistance] = useState(0);
  const clock = useRef(new Animated.Value(0)).current;
  const motion = useMemo(
    () => choreography(distance, royal, welcome),
    [distance, royal, welcome],
  );
  useEffect(() => {
    clock.setValue(0);
    if (!active || reduced || !animate || distance < 16) return;
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: motion.duration,
        duration: motion.duration,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [active, animate, clock, distance, motion, reduced]);
  const slip = royal ? clock.interpolate(motion.tumble) : null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        left: royal ? 28 : 18,
        right: royal ? 28 : 18,
        top: royal || welcome ? -17 : -14,
        zIndex: 2,
        height: H,
      }}
      onLayout={({ nativeEvent }) =>
        setDistance(Math.max(0, Math.floor(nativeEvent.layout.width) - W))
      }
    >
      <Animated.View
        style={{
          width: W,
          height: H,
          overflow: "hidden",
          opacity: slip?.interpolate({
            inputRange: [0, 23, 45],
            outputRange: [1, 1, 0],
            extrapolate: "clamp",
          }),
          transform: [
            { translateX: clock.interpolate(motion.travel) },
            { translateY: slip ?? 0 },
            {
              rotate:
                slip?.interpolate({
                  inputRange: [-4, 0, 12, 20, 50],
                  outputRange: ["-8deg", "0deg", "20deg", "36deg", "86deg"],
                }) ?? "0deg",
            },
            { scaleX: clock.interpolate(motion.facing) },
          ],
        }}
      >
        <Animated.View
          style={{
            width: W * frameCount,
            height: H,
            transform: [
              {
                translateX: clock.interpolate({
                  ...motion.frames,
                  extrapolate: "clamp",
                }),
              },
            ],
          }}
        >
          <Image
            accessible={false}
            source={royal ? royalSprites : authArtwork(sprites)}
            contentFit="fill"
            transition={0}
            style={{ width: "100%", height: "100%" }}
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
