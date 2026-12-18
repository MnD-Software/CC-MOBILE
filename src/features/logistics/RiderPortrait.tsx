import { useTheme } from "@/theme/ThemeProvider";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BakeryScene } from "../account/BakeryScene";
import type { RiderSession } from "./odoo-rider-api";
import { RiderButton, RiderNotice, RiderText, useRiderColors } from "./RiderUI";
import { TypingScrollView } from "@/components/ui/TypingScrollView";

export function RiderPortrait({
  session,
  visible,
  close,
}: {
  session: RiderSession;
  visible: boolean;
  close: () => void;
}) {
  const c = useRiderColors();
  const { preference, setPreference, persistenceError } = useTheme();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const queryKey = ["odoo-rider", session.id, "portrait"];
  const photo = useQuery({
    queryKey,
    queryFn: async () => {
      const owner = await digestStringAsync(
        CryptoDigestAlgorithm.SHA256,
        JSON.stringify([session.origin, session.portraitOwner ?? session.id]),
      );
      const key = "cakecity.rider-portrait." + owner;
      return { key, uri: await AsyncStorage.getItem(key) };
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  async function change(remove = false) {
    if (!photo.data || busy) return;
    setBusy(true);
    setError("");
    const { key } = photo.data;
    try {
      let uri: string | null = null;
      if (remove) await AsyncStorage.removeItem(key);
      else {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.9,
        });
        if (result.canceled) return;
        const asset = result.assets[0];
        const side = Math.min(asset.width, asset.height);
        const image = await ImageManipulator.manipulateAsync(
          asset.uri,
          [
            ...(side > 0
              ? [
                  {
                    crop: {
                      originX: Math.floor((asset.width - side) / 2),
                      originY: Math.floor((asset.height - side) / 2),
                      width: side,
                      height: side,
                    },
                  },
                ]
              : []),
            { resize: { width: 256 } },
          ],
          {
            base64: true,
            compress: 0.8,
            format: ImageManipulator.SaveFormat.JPEG,
          },
        );
        if (!image.base64) throw Error();
        uri = "data:image/jpeg;base64," + image.base64;
        await AsyncStorage.setItem(key, uri);
      }
      cache.setQueryData(queryKey, { key, uri });
    } catch {
      setError(
        "Couldn’t update your photo. Check photo access and device storage, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function avatar(size: number) {
    return photo.data?.uri ? (
      <Image
        accessible={false}
        source={{ uri: photo.data.uri }}
        cachePolicy="none"
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    ) : (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: c.quiet,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <RiderText
          maxFontSizeMultiplier={1.25}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontSize: size * 0.36,
            lineHeight: size * 0.48,
            fontWeight: "700",
            textAlign: "center",
          }}
        >
          {session.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join("")
            .toUpperCase()}
        </RiderText>
      </View>
    );
  }
  return (
    <>
      {avatar(32)}
      <Modal
        visible={visible}
        onRequestClose={close}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: c.panel }}>
          <TypingScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 36,
              gap: 16,
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <RiderText
                accessibilityRole="header"
                style={{
                  flex: 1,
                  fontSize: 24,
                  lineHeight: 32,
                  fontWeight: "700",
                }}
              >
                My profile
              </RiderText>
              <Pressable
                accessibilityLabel="Close profile"
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => ({
                  minHeight: 44,
                  minWidth: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <RiderText style={{ fontWeight: "600", color: c.brandStrong }}>
                  Done
                </RiderText>
              </Pressable>
            </View>
            <View>
              <BakeryScene />
              <View
                style={{
                  alignSelf: "flex-start",
                  marginTop: -40,
                  marginLeft: 14,
                  borderRadius: 48,
                  padding: 4,
                  backgroundColor: c.panel,
                }}
              >
                {avatar(84)}
              </View>
            </View>
            <RiderText
              style={{
                fontSize: 24,
                lineHeight: 32,
                fontWeight: "700",
                flexShrink: 1,
              }}
            >
              {session.name}
            </RiderText>
            <RiderText style={{ color: c.secondary }}>
              Your rider photo is private to this device.
            </RiderText>
            {photo.isError ? (
              <RiderButton
                label="Retry loading photo"
                onPress={() => void photo.refetch()}
              />
            ) : (
              <RiderButton
                label={photo.data?.uri ? "Change photo" : "Add photo"}
                icon="camera-outline"
                loading={busy || photo.isPending}
                onPress={() => void change()}
              />
            )}
            {photo.data?.uri ? (
              <RiderButton
                label="Remove photo"
                variant="ghost"
                disabled={busy}
                onPress={() => void change(true)}
              />
            ) : null}
            {error ? <RiderNotice error message={error} /> : null}
            <RiderText
              accessibilityRole="header"
              style={{
                fontSize: 18,
                lineHeight: 25,
                fontWeight: "600",
                marginTop: 6,
              }}
            >
              Appearance
            </RiderText>
            <View
              accessibilityRole="radiogroup"
              style={{
                borderRadius: 16,
                overflow: "hidden",
                backgroundColor: c.quiet,
              }}
            >
              {(["system", "light", "dark"] as const).map((choice, index) => (
                <Pressable
                  key={choice}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: choice === preference }}
                  onPress={() => setPreference(choice)}
                  style={({ pressed }) => ({
                    minHeight: 52,
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    gap: 12,
                    alignItems: "center",
                    flexDirection: "row",
                    borderTopWidth: index ? 1 : 0,
                    borderColor: c.line,
                    backgroundColor: pressed ? c.brandLight : "transparent",
                  })}
                >
                  <Ionicons
                    name={
                      choice === "system"
                        ? "phone-portrait-outline"
                        : choice === "light"
                          ? "sunny-outline"
                          : "moon-outline"
                    }
                    size={20}
                    color={c.secondary}
                  />
                  <RiderText style={{ flex: 1, fontSize: 16, lineHeight: 23 }}>
                    {choice === "system"
                      ? "System"
                      : choice === "light"
                        ? "Light"
                        : "Dark"}
                  </RiderText>
                  {preference === choice ? (
                    <Ionicons
                      name="checkmark"
                      color={c.brandStrong}
                      size={22}
                    />
                  ) : null}
                </Pressable>
              ))}
            </View>
            {persistenceError ? (
              <RiderNotice
                error
                message="Appearance changed for this session. Your device could not save it."
              />
            ) : null}
          </TypingScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
