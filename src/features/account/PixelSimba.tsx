import { fallDuration, hiddenAt, rimFall } from "./simba-balance";
import { svgUri } from "../../components/ui/svg-uri";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Image } from "expo-image";
import { authArtwork } from "../auth/authArtwork";
import { useReducedMotion } from "@/design/useReducedMotion";
import { useScreenActive } from "@/design/useScreenActive";

// One logical point per pixel. The pet fits into the existing profile gap.
const W = 34,
  H = 18;
const palette: Record<string, string> = {
  k: "#401E16",
  m: "#753018",
  c: "#A54B1B",
  a: "#D77B22",
  g: "#F6AE24",
  y: "#FFDA38",
  w: "#FFF1B8",
  p: "#EB1479",
  b: "#20130E",
  e: "#83AE30",
};
// A heavy ruff extends over the shoulder. Keep the bridge short and the
// muzzle square, with a pale chin below the nose even at one point per cell.
const head = [
  ".....kkkkkk.....",
  "...kkccaayyk....",
  "..kcckkgyyygk...",
  ".kcmkgckgggyyk..",
  ".kmcckkgyyyggk..",
  "kcmccmgyyykkyk..",
  "kmccmckgyyebgyk.",
  ".kmmcckgyyyywwbb",
  "kmcmccmkgygwwwwk",
  "kmmcmcckggwwwwk.",
  ".kmcmmmckkwwkk..",
  ".kmmkcmmcgyyk...",
  "..kk.kmmcgak....",
  "......kkmk......",
  "........k.......",
];
const body = [
  "...kkkkkkkkkkkkkk..",
  ".kkgyyyggggggggygk.",
  "kgyyyyyyyyyyyyyyygk",
  "kgyyyyyyyyyyyyggggk",
  "kgyyyggggggggggagak",
  ".kgggaawwwwwaaggak.",
  "..kaaakkkkkkkkkkk..",
];
const crown = ["g..y..g", "gygygyg", "gyypyyg", ".ggggg."];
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
closed[5] = "kcmccmgyyyyyyk..";
closed[6] = "kmccmckgyykbgyk.";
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
const fallFrames = { slip: walking + 4, grab, scramble, blink, crouch, still };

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
      const kick = frame === scramble;
      draw(4, kick ? 1 : 3, [
        ".kkk.......",
        "kcmk.......",
        "kmmkk......",
        ".kkkgkk....",
        "....kggkk..",
        ".....kkggkk",
        ".......kkgg",
      ]);
      draw(10, 7, body);
      draw(9, kick ? 11 : 14, ["kkkkkkk", "kyyyggkk", ".kkkkkkk"]);
      draw(14, kick ? 15 : 13, ["kggggk", ".kkkkk"]);
      draw(17, 1, head);
      if (royal) draw(22, 0, crown);
      draw(16, kick ? 11 : 10, [
        "..kkk.....",
        ".kyyykkkkk",
        ".kyyyyyggk",
        "..kkkkkkk.",
      ]);
      draw(23, kick ? 14 : 13, [
        "...kkkkk",
        ".kkggyyyk",
        "kyyykkkk",
        ".kkk....",
      ]);
    } else if (frame === sleep || frame === breathe) {
      draw(6, frame === breathe ? 8 : 9, body);
      draw(4, 12, [
        "..kaagggggggggggggk",
        ".kagggggggggggggggk",
        ".kgygggaaaaaaaakkk.",
        "..kgyyyyyyygkmck...",
        "...kkkkkkkkkmmmk...",
        "............kkk....",
      ]);
      draw(16, 3, closed);
      draw(23, 16, ["kyyykkyyyk", ".kkkk.kkkk"]);
    } else {
      const fast = frame >= running;
      const gait = fast ? run : walk;
      const tick = frame < walking ? 0 : frame - (fast ? running : walking);
      const lift = fast
        ? [0, 0, 1, 1, 0, 1][tick]
        : frame >= walking && tick % 4 === 2
          ? 1
          : 0;
      const y = 7 + (frame === crouch ? 2 : 0) - lift;
      const swing = Math.round(Math.sin((tick * 2 * Math.PI) / gait.length));
      // A long curved tail with a distinct dark brush at the tip.
      draw(0, y - 4 + swing, [
        "...kkk....",
        "..kgkgk....",
        ".kck.kgk...",
        "kmck.kgk...",
        "kmk..kgk...",
        ".k....kgkkk",
        ".......kggg",
        "........kkk",
      ]);
      // Far legs first. Hind knees lead into the hock, forelegs hinge back.
      for (const [hip, phase, far] of [
        [12, fast ? 3 : 4, 1],
        [24, fast ? 1 : 2, 1],
        [12, fast ? 4 : 0, 0],
        [24, fast ? 0 : 6, 0],
      ]) {
        const [dx, up] =
          frame < walking
            ? [far ? -2 : 0, 0]
            : gait[(tick + phase) % gait.length];
        const foot = hip + dx,
          floor = 17 - up;
        const joint = y + 2;
        for (let row = joint; row < floor; row++) {
          const t = (row - joint) / (floor - joint);
          const bend =
            hip === 12
              ? 1.1 * Math.sin(2 * Math.PI * t)
              : -0.5 * Math.sin(Math.PI * t);
          const x = Math.round(hip + dx * t + bend);
          draw(x - 2, row, [far ? "kack" : "kggk"]);
        }
        draw(
          foot - 2,
          floor - 1,
          far ? ["kaaak", ".kkkk"] : ["kyyyk", ".kkkk"],
        );
      }
      draw(8, y, body);
      draw(18, y - 6, frame === blink || frame === crouch ? closed : head);
      if (royal && frame !== crouch) draw(23, 0, crown);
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

// Both native tilt and the web walk share the same sprites and timed routine.
export const navbarPet = {
  source: royalSprites,
  width: W,
  height: H,
  frameCount,
  still,
  blink,
  crouch,
  walking,
  running,
  runFrames: run.length,
  grab,
  fallFrames,
};
export function navbarRoutine(distance: number) {
  return choreography(distance, true, false);
}

// One native clock drives position, direction and sprite. Mirroring happens
// only at a complete stop, while the paws are together.
function choreography(distance: number, royal: boolean, welcome: boolean) {
  const travel = { inputRange: [0], outputRange: [0] };
  const frames = { inputRange: [0], outputRange: [welcome ? -sleep * W : 0] };
  const facing = { inputRange: [0], outputRange: [1] };
  const tumble = { inputRange: [0], outputRange: [0] };
  const tilt = { inputRange: tumble.inputRange, outputRange: [0] };
  const visibility = { inputRange: tumble.inputRange, outputRange: [1] };
  let fallStart = -fallDuration;
  let time = 0,
    x = 0,
    direction = 1;
  let returnStart = 0;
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
        // Sample just the moving part of the arc. The hidden interval needs
        // two endpoints, with no extra animation work while out of sight.
        fallStart = time;
        tumble.inputRange.push(time);
        tumble.outputRange.push(0);
        tilt.outputRange.push(0);
        visibility.outputRange.push(1);
        travel.inputRange.push(time);
        travel.outputRange.push(x);
        for (let ms = 0; ms < fallDuration; ) {
          const duration = ms === hiddenAt ? 1000 : 20;
          pose(fallFrames[rimFall(ms).pose], duration);
          ms += duration;
          const slip = rimFall(ms);
          tumble.inputRange.push(time);
          tumble.outputRange.push(slip.y);
          tilt.outputRange.push(slip.angle);
          visibility.outputRange.push(slip.opacity);
          travel.inputRange.push(time);
          travel.outputRange.push(end + slip.x);
        }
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
    if (end === distance) returnStart = time;
  }
  travel.inputRange.push(time);
  travel.outputRange.push(0);
  facing.inputRange.push(time);
  facing.outputRange.push(direction);
  tumble.inputRange.push(time);
  tumble.outputRange.push(0);
  tilt.outputRange.push(0);
  visibility.outputRange.push(1);
  return {
    duration: time,
    travel,
    frames,
    facing,
    tumble,
    tilt,
    visibility,
    fallStart,
    returnStart,
  };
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
  // The navbar pet is explicitly enabled by the member. Other appearances
  // continue to follow the device's motion and battery preferences.
  const reduced = useReducedMotion() && !royal;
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
          opacity: royal ? clock.interpolate(motion.visibility) : 1,
          transform: [
            { translateX: clock.interpolate(motion.travel) },
            { translateY: slip ?? 0 },
            {
              rotate: royal
                ? clock.interpolate({
                    inputRange: motion.tilt.inputRange,
                    outputRange: motion.tilt.outputRange.map(
                      (angle) => angle + "deg",
                    ),
                  })
                : "0deg",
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
