import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { useState } from "react";
import { Modal, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BakeryScene } from "../account/BakeryScene";
import type { RiderSession } from "./odoo-rider-api";
import {
  RiderButton,
  RiderHeading,
  RiderNotice,
  RiderText,
  useRiderColors,
} from "./RiderUI";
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
        <RiderText style={{ fontSize: size * 0.36, fontWeight: "700" }}>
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
      {avatar(34)}
      <Modal
        visible={visible}
        onRequestClose={close}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: c.panel }}>
          <TypingScrollView
            contentContainerStyle={{
              padding: 20,
              gap: 16,
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
            }}
          >
            <RiderHeading
              title="My profile"
              action={
                <RiderButton label="Done" variant="ghost" onPress={close} />
              }
            />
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
            <RiderText style={{ fontSize: 24, fontWeight: "700" }}>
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
          </TypingScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
