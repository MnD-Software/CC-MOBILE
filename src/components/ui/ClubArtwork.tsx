import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";

type Motif = "coupon" | "points" | "appearance";

/** Decorative only. The enclosing control supplies the accessible label. */
export function ClubArtwork({ motif }: { motif: Motif }) {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.frame}
    >
      {motif === "points" ? (
        <>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.coinEdge, { bottom: 2 + i * 5 }]} />
          ))}
          <LinearGradient
            colors={["#FFF2B9", "#FFC453", "#DC801F"]}
            style={styles.coin}
          >
            <View style={styles.ring}>
              <Ionicons name="star" size={17} color="#944611" />
            </View>
          </LinearGradient>
          <Ionicons
            name="sparkles"
            color="#E9A631"
            size={14}
            style={styles.glint}
          />
        </>
      ) : motif === "appearance" ? (
        <>
          <View
            style={[
              styles.swatch,
              { backgroundColor: "#F2B541", transform: [{ rotate: "-24deg" }] },
            ]}
          />
          <View
            style={[
              styles.swatch,
              {
                left: 12,
                backgroundColor: "#54BCE4",
                transform: [{ rotate: "-4deg" }],
              },
            ]}
          />
          <LinearGradient
            colors={["#FF80B8", "#BA005E"]}
            style={[
              styles.swatch,
              { left: 21, transform: [{ rotate: "18deg" }] },
            ]}
          >
            <View style={styles.sampleLine} />
            <View style={[styles.sampleLine, { width: 14, opacity: 0.65 }]} />
            <View style={styles.pin} />
          </LinearGradient>
        </>
      ) : (
        <>
          <View
            style={[
              styles.ticket,
              {
                top: 4,
                left: 1,
                backgroundColor: "#47AEDB",
                transform: [{ rotate: "-13deg" }],
              },
            ]}
          />
          <LinearGradient
            colors={["#F3529D", "#AF005E"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.ticket,
              { top: 12, left: 6, transform: [{ rotate: "8deg" }] },
            ]}
          >
            <Ionicons name="heart" color="#FFF4DE" size={15} />
            <View style={styles.tear} />
            {[{ left: -4 }, { right: -4 }].map((edge, i) => (
              <View
                key={i}
                style={[
                  styles.notch,
                  edge,
                  { backgroundColor: colors.surface },
                ]}
              />
            ))}
          </LinearGradient>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: 54, height: 44 },
  coinEdge: {
    position: "absolute",
    left: 2,
    width: 34,
    height: 13,
    borderRadius: 7,
    backgroundColor: "#EB9330",
    borderColor: "#FFD578",
    borderWidth: 1,
  },
  coin: {
    position: "absolute",
    left: 12,
    top: 2,
    width: 37,
    height: 37,
    borderRadius: 19,
    borderColor: "#D98223",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "10deg" }],
  },
  ring: {
    width: 29,
    height: 29,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: "#FFF1B6",
    alignItems: "center",
    justifyContent: "center",
  },
  glint: { position: "absolute", left: 0, top: 0 },
  swatch: {
    position: "absolute",
    left: 4,
    top: 4,
    width: 25,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FFFFFF87",
    padding: 4,
    gap: 3,
  },
  sampleLine: {
    height: 2,
    width: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 1,
  },
  pin: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#FFF8EA",
    alignSelf: "center",
    marginTop: "auto",
  },
  ticket: {
    position: "absolute",
    width: 45,
    height: 27,
    borderRadius: 5,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    overflow: "hidden",
  },
  tear: {
    position: "absolute",
    left: 30,
    top: 3,
    bottom: 3,
    borderLeftWidth: 1,
    borderStyle: "dashed",
    borderColor: "#FFFFFFA8",
  },
  notch: {
    position: "absolute",
    top: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
