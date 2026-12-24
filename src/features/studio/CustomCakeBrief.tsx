import { Image as Artwork } from "expo-image";
import { useReducedMotion } from "@/design/useReducedMotion";
import { CustomCakeBudget } from "./CustomCakeBudget";
import { DesignIdea } from "./DesignIdea";
import { DEFAULT_BUDGET, validCakeBudget } from "./custom-budget";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CelebrationCake } from "./CelebrationCake";
import { LinearGradient } from "expo-linear-gradient";
import { RequestedTime } from "@/features/commerce/RequestedTime";
import { validRequestTime } from "@/features/commerce/preparation";
import { LoadingImage as Image } from "@/components/ui/LoadingImage";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { Text } from "@/components/ui/Typography";
import { Button } from "@/components/ui/Button";
import { Chip, useToast } from "@/components/ui/Commerce";
import { Input } from "@/components/ui/Input";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

type Inspiration = Pick<
  ImagePicker.ImagePickerAsset,
  "fileName" | "mimeType" | "uri"
>;

const occasions = ["Birthday", "Wedding", "Anniversary", "Other"];

function assetFromResult(
  result:
    | ImagePicker.ImagePickerResult
    | ImagePicker.ImagePickerErrorResult
    | null,
) {
  if (!result || !("canceled" in result) || result.canceled) return null;
  const asset = result.assets?.[0];
  return asset
    ? {
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        uri: asset.uri,
      }
    : null;
}

export function CustomCakeBrief({
  onFieldFocus,
  onFieldBlur,
}: {
  onFieldFocus?: (
    event: Parameters<NonNullable<TextInputProps["onFocus"]>>[0],
    label: string,
  ) => void;
  onFieldBlur?: TextInputProps["onBlur"];
}) {
  const styles = useThemedStyles(baseStyles);
  const toast = useToast();
  const [occasion, setOccasion] = useState(occasions[0]);
  const [otherOccasion, setOtherOccasion] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const pickerOpen = useRef(false);
  const [date, setDate] = useState("");
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [notes, setNotes] = useState("");
  const [inspiration, setInspiration] = useState<Inspiration | null>(null);

  useEffect(() => {
    let current = true;
    void ImagePicker.getPendingResultAsync()
      .then((result) => {
        const asset = assetFromResult(result);
        if (current && asset) setInspiration(asset);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  async function chooseInspiration(camera = false) {
    if (pickerOpen.current) return;
    pickerOpen.current = true;
    setChoosing(true);
    try {
      if (camera && Platform.OS !== "web") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        setCameraBlocked(!permission.granted && !permission.canAskAgain);
        if (!permission.granted) {
          toast("Allow camera access to photograph a cake, or choose a photo.");
          return;
        }
      }
      const result = camera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            cameraType: ImagePicker.CameraType.back,
            quality: 0.82,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.78,
          });
      const asset = assetFromResult(result);
      if (asset) {
        setInspiration(asset);
        toast("Your inspiration photo is ready.");
      }
    } catch {
      toast(
        camera
          ? "Camera unavailable. Choose a photo from your library."
          : "Your photo could not be opened. Please try again.",
      );
    } finally {
      pickerOpen.current = false;
      setChoosing(false);
    }
  }

  async function shareInspiration() {
    if (!inspiration) {
      await chooseInspiration();
      return;
    }
    if (!(await Sharing.isAvailableAsync())) {
      toast("Sharing is not available on this device.");
      return;
    }
    await Sharing.shareAsync(inspiration.uri, {
      dialogTitle: "Share your Cake City inspiration",
      mimeType: inspiration.mimeType ?? "image/jpeg",
    });
  }

  function reviewQuote() {
    const summary = [
      "Hello Cake City, I would like a custom cake quote.",
      `Occasion: ${occasion === "Other" ? otherOccasion.trim() || "Other" : occasion}`,
      notes.trim() ? `Design notes: ${notes.trim()}` : null,
      inspiration
        ? "I have a reference photo to share separately."
        : "I would love help choosing a design.",
    ]
      .filter(Boolean)
      .join("\n");
    router.push({
      pathname: "/requests",
      params: {
        kind: "custom_cake",
        details: summary,
        budget,
        preferredDate: date,
      },
    });
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.inspirationCard}>
        {inspiration ? (
          <View style={styles.previewFrame}>
            <Image
              cachePolicy="memory-disk"
              contentFit="contain"
              source={{ uri: inspiration.uri }}
              style={styles.preview}
            />
            <Pressable
              accessibilityLabel="Remove selected inspiration photo"
              accessibilityRole="button"
              onPress={() => setInspiration(null)}
              style={styles.removePhoto}
            >
              <Ionicons color="#FFFFFF" name="close" size={16} />
            </Pressable>
          </View>
        ) : (
          <InspirationCarousel
            choosing={choosing}
            onChoose={() => void chooseInspiration()}
          />
        )}
        <View style={styles.actions}>
          <Button
            label={inspiration ? "Retake photo" : "Take photo"}
            disabled={choosing}
            onPress={() => void chooseInspiration(true)}
            size="sm"
            variant="outline"
          />
          <Button
            label="Photo library"
            disabled={choosing}
            onPress={() => void chooseInspiration()}
            size="sm"
            variant="outline"
          />
        </View>
        {cameraBlocked ? (
          <Button
            label="Open camera settings"
            size="sm"
            variant="outline"
            onPress={() =>
              void Linking.openSettings().catch(() =>
                toast("Enable the camera in your phone settings."),
              )
            }
          />
        ) : null}
        {inspiration ? (
          <Text style={styles.privacyNote}>
            Your photo stays on this device until you share it.
          </Text>
        ) : null}
        {inspiration ? (
          <View style={styles.actions}>
            <Button
              disabled={!inspiration}
              label="Share photo"
              onPress={() => void shareInspiration()}
              size="sm"
            />
          </View>
        ) : null}
      </View>
      <Text accessibilityRole="header" style={styles.inspirationTitle}>
        Cake details
      </Text>
      <View style={styles.occasionSection}>
        <Text style={styles.fieldLabel}>What are we celebrating?</Text>
        <View style={styles.chips}>
          {occasions.map((item) => (
            <Chip
              key={item}
              label={item}
              onPress={() => setOccasion(item)}
              selected={occasion === item}
            />
          ))}
        </View>
      </View>

      {occasion === "Other" ? (
        <Input
          disableFullscreenUI
          label="Your occasion"
          maxLength={120}
          placeholder="What are you celebrating?"
          value={otherOccasion}
          onChangeText={setOtherOccasion}
          onFocus={(event) => onFieldFocus?.(event, "Your occasion")}
          onBlur={onFieldBlur}
        />
      ) : null}
      <RequestedTime label="Cake date & time" value={date} onChange={setDate} />
      <CustomCakeBudget onChange={setBudget} value={budget} />
      <DesignIdea
        key={occasion + budget}
        occasion={occasion}
        budget={budget}
        notes={notes}
        onChange={setNotes}
      />
      <Input
        disableFullscreenUI
        label="Your design notes"
        maxLength={3500}
        multiline
        onChangeText={setNotes}
        placeholder="Theme, colours, flavour, serving size and message…"
        value={notes}
        onFocus={(event) => onFieldFocus?.(event, "Your design notes")}
        onBlur={onFieldBlur}
      />

      <Button
        label="Review quote request"
        disabled={!validCakeBudget(budget) || !validRequestTime(date)}
        onPress={reviewQuote}
      />
      <Text style={styles.handoffNote}>
        {inspiration ? "Share your photo separately. " : ""}You can review your
        details before sending.
      </Text>
    </View>
  );
}

function InspirationCarousel({
  choosing,
  onChoose,
}: {
  choosing: boolean;
  onChoose: () => void;
}) {
  const { width } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const reduced = useReducedMotion();
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  const slides = ["Lotus Biscoff", "Rainbow celebration"];
  const go = (i: number) => {
    setPage(i);
    scroller.current?.scrollTo({ x: i * pageWidth, animated: !reduced });
  };
  return (
    <View
      style={styles.pickArea}
      onLayout={(event) => {
        const measured = event.nativeEvent.layout.width;
        if (measured === pageWidth) return;
        setPageWidth(measured);
        scroller.current?.scrollTo({ x: page * measured, animated: false });
      }}
    >
      <ScrollView
        horizontal
        pagingEnabled
        ref={scroller}
        showsHorizontalScrollIndicator={false}
        accessibilityLabel="Cake inspiration"
        scrollEventThrottle={32}
        onScroll={(event) => {
          if (pageWidth)
            setPage(
              Math.max(
                0,
                Math.min(
                  1,
                  Math.round(event.nativeEvent.contentOffset.x / pageWidth),
                ),
              ),
            );
        }}
      >
        {slides.map((name, i) => {
          const lotus = i === 0;
          return (
            <Pressable
              key={name}
              disabled={choosing}
              accessibilityState={{ busy: choosing }}
              accessibilityRole="button"
              accessibilityLabel={"Add inspiration photo, " + name}
              onPress={onChoose}
              style={({ pressed }) => [
                { width: pageWidth || width - 32 },
                pressed && styles.pressed,
              ]}
            >
              <LinearGradient
                colors={
                  lotus
                    ? ["#302033", "#642449", "#9B2865"]
                    : ["#FFF0EA", "#FFE3E8", "#F5D9EB"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.canvas, { width: "100%" }]}
              >
                {lotus ? (
                  <>
                    <Artwork
                      accessible={false}
                      source={require("../../../assets/cake-city-lotus.avif")}
                      contentFit="cover"
                      style={{
                        position: "absolute",
                        right: "-10%",
                        width: "76%",
                        top: 0,
                        height: "100%",
                      }}
                    />
                    <LinearGradient
                      pointerEvents="none"
                      colors={["#311727", "#40162E", "#54183447", "#47132708"]}
                      locations={[0, 0.385, 0.72, 1]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </>
                ) : (
                  <CelebrationCake />
                )}
                <View style={[styles.pickCopy, lotus && { width: "61%" }]}>
                  <Text
                    style={[
                      styles.pickTitle,
                      !lotus &&
                        (pageWidth || width - 32) < 332 &&
                        styles.compactTitle,
                      lotus && { color: "#FFFFFF" },
                    ]}
                  >
                    Have a design{"\n"}in mind?
                  </Text>
                  <View
                    style={{
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      borderRadius: 22,
                      minHeight: 44,
                      backgroundColor: lotus ? "#FFFFFF" : "#A31159",
                      paddingHorizontal: 13,
                    }}
                  >
                    <Ionicons
                      name="images-outline"
                      size={17}
                      color={lotus ? "#9B145A" : "#FFFFFF"}
                    />
                    <Text
                      style={{
                        color: lotus ? "#83134B" : "#FFFFFF",
                        fontWeight: "700",
                        flexShrink: 1,
                        fontSize: 13,
                      }}
                    >
                      {choosing ? "Opening..." : "Choose photo"}
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </Pressable>
          );
        })}
      </ScrollView>
      <View
        style={{
          alignSelf: "center",
          flexDirection: "row",
        }}
      >
        {slides.map((name, i) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={"Show " + name}
            accessibilityState={{ selected: i === page }}
            onPress={() => go(i)}
            style={{
              width: 32,
              height: 28,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: i === page ? 22 : 7,
                height: 6,
                borderRadius: 3,
                backgroundColor: colors.brandStrong,
                opacity: i === page ? 1 : 0.51,
              }}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  wrapper: { gap: 16 },
  occasionSection: { gap: 8 },
  fieldLabel: { color: tokens.color.ink, fontSize: 13, fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  inspirationCard: {
    gap: 12,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderColor: tokens.color.border,
  },
  inspirationTitle: {
    color: tokens.color.ink,
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  pickArea: { borderRadius: 24, overflow: "hidden" },
  canvas: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    minHeight: 158,
    borderRadius: 24,
    flex: 1,
    justifyContent: "center",
    overflow: "hidden",
  },
  pickCopy: { alignItems: "flex-start", gap: 14, width: "53%" },
  pickTitle: {
    fontSize: 22,
    lineHeight: 27,
    textAlign: "left",
    letterSpacing: -0.5,
    fontWeight: "700",
    color: "#522039",
  },
  compactTitle: { fontSize: 19, lineHeight: 23 },
  previewFrame: {
    height: 244,
    overflow: "hidden",
    borderRadius: 17,
    backgroundColor: tokens.color.surfaceTint,
  },
  preview: { width: "100%", height: "100%" },
  removePhoto: {
    position: "absolute",
    top: 9,
    right: 9,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(37,25,20,0.75)",
  },
  privacyNote: { color: tokens.color.muted, fontSize: 11, lineHeight: 16 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },
  handoffNote: {
    marginTop: -7,
    color: tokens.color.muted,
    fontSize: 11.5,
    lineHeight: 17,
    textAlign: "center",
  },
  pressed: { opacity: 0.76, transform: [{ scale: 0.99 }] },
});
