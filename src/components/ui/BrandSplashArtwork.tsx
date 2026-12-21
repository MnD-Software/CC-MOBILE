import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { tokens } from "../../theme/tokens";

const pink = tokens.color.brand;

// A single continuous icing line.
const flourish = {
  uri:
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="390" viewBox="0 0 400 130" fill="none">
<path d="M-8 23C58 24 62 104 124 84C151 75 138 52 129 65C116 84 179 116 205 81C221 59 184 51 196 77C205 49 229 59 205 81C181 103 246 112 278 89C327 54 318 17 302 40C281 70 362 109 412 65" stroke="#fffaf6" stroke-width="2.1" stroke-linecap="round"/>
<path d="M74 38Q74 48 84 49Q74 49 74 60Q74 49 64 49Q74 48 74 38M339 75Q339 89 351 89Q339 89 339 104Q339 89 327 89Q339 89 339 75" fill="#fffaf6"/>
</svg>`),
};

// The heart cake is the year-round splash, independent of promotions.
export function BrandSplash() {
  const { width, height } = useWindowDimensions();
  // Keep the original contact shadows and crop around the right-hand subject.
  // Anchor the tabletop at the bottom so the ribbon runs off the screen.
  const size = Math.min(width * 1.075, height * 0.61);
  const top = height - size;
  const left = width / 2 - size * 1.025;
  const logo = Math.min(214, width * 0.48, top * 0.78);
  return (
    <View
      style={styles.page}
      accessible
      accessibilityLabel="Cake City. Celebrate with love."
    >
      <StatusBar style="light" />
      <Image
        source={require("../../../assets/cake-city-pink-heart.jpg")}
        contentFit="contain"
        transition={0}
        accessible={false}
        style={{
          position: "absolute",
          top,
          width: size * 1.5,
          height: size,
          left,
        }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[pink, pink + "00"]}
        style={{
          position: "absolute",
          top: top - 1,
          width,
          height: size * 0.085,
        }}
      />
      {width > size * 0.95 ? (
        <LinearGradient
          pointerEvents="none"
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          colors={[pink, pink + "00", pink + "00", pink]}
          locations={[0, 0.12, 0.955, 1]}
          style={{
            position: "absolute",
            top: top - 1,
            left: left - 1,
            width: size * 1.5 + 2,
            height: size + 1,
          }}
        />
      ) : null}
      <Image
        source={require("../../../assets/cake-city-logo.png")}
        tintColor="#FFF3E6"
        contentFit="contain"
        accessible={false}
        transition={0}
        style={{
          position: "absolute",
          width: logo,
          height: logo * 0.72,
          top: top * 0.5 - logo * 0.36,
        }}
      />
      <Image
        source={flourish}
        accessible={false}
        transition={0}
        contentFit="fill"
        style={{
          position: "absolute",
          width,
          height: Math.min(width * 0.325, top * 0.39),
          top: top * 0.69,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: pink,
    alignItems: "center",
    overflow: "hidden",
  },
});
