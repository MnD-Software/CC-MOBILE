import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { legacyDetails, savedScene } from "./SavedCakePreview";
import { ModelScene } from "./ModelScene";
import { sceneHtml } from "./cake-scene";
import { shareCakePortrait } from "./share-cake-portrait";

type Draft = Parameters<typeof savedScene>[0];

export function DesignActions({ draft }: { draft: Draft }) {
  const [open, setOpen] = useState(false);
  const sendGift = useRef(false);
  const { customer } = useAuth();
  return (
    <>
      <Button
        label="Bring my cake to life"
        variant="outline"
        size="sm"
        onPress={() => setOpen(true)}
      />
      <BottomSheet
        visible={open}
        slideFromBottom
        title="Your cake portrait"
        onClose={() => setOpen(false)}
        onClosed={() => {
          if (!sendGift.current) return;
          sendGift.current = false;
          router.push(customer ? "/loyalty?gifts=send" : "/sign-in");
        }}
      >
        {open ? (
          <Portrait
            key={JSON.stringify([draft.name, draft.selections, draft.message])}
            draft={draft}
            onGift={() => {
              sendGift.current = true;
              setOpen(false);
            }}
          />
        ) : null}
      </BottomSheet>
    </>
  );
}

function Portrait({ draft, onGift }: { draft: Draft; onGift: () => void }) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackActions = width < 380 || fontScale > 1.05 || Platform.OS === "web";
  const [image, setImage] = useState("");
  const [ready, setReady] = useState(false);
  const receivePicture = useCallback((uri: string) => {
    setImage(uri);
    setReady(true);
  }, []);
  const [error, setError] = useState(false);
  const [inside, setInside] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState(false);
  const locked = useRef(false);
  const legacy = !draft.selections.decor_names;
  const details = useQuery({
    queryKey: [
      "saved-cake-details",
      draft.selections.cake,
      draft.selections.variant,
      draft.selections.extras,
    ],
    queryFn: ({ signal }) => legacyDetails(draft, signal),
    enabled: legacy,
    retry: false,
    staleTime: 60000,
  });
  const scene = useMemo(() => {
    if (legacy && !details.data) return null;
    const config = {
      ...savedScene(draft, ["#F0C4D7", "#A8D8E1"], details.data),
      slice: inside,
    };
    return { config, html: sceneHtml(config, false, true) };
  }, [draft, legacy, details.data, inside]);
  useEffect(() => {
    if (ready || error) return;
    const timer = setTimeout(() => setError(true), 15000);
    return () => clearTimeout(timer);
  }, [attempt, error, ready]);
  const unavailable =
    error || (legacy && !details.data && (details.isPaused || details.isError));
  async function share() {
    if (locked.current || !image) return;
    locked.current = true;
    setSharing(true);
    setShareError(false);
    try {
      await shareCakePortrait(image);
    } catch {
      setShareError(true);
    } finally {
      locked.current = false;
      setSharing(false);
    }
  }
  return (
    <View
      style={{ gap: 12, width: "100%", maxWidth: 410, alignSelf: "center" }}
    >
      <View
        pointerEvents={sharing ? "none" : "auto"}
        style={{
          width: "100%",
          maxWidth: 410,
          alignSelf: "center",
          aspectRatio: 1,
          overflow: "hidden",
          backgroundColor: colors.surfaceRaised,
          borderRadius: 20,
          justifyContent: "center",
        }}
      >
        {unavailable ? (
          <Text style={{ padding: 20, textAlign: "center", color: colors.ink }}>
            We couldn’t render this design. Your sketch is unchanged.
          </Text>
        ) : scene ? (
          <ModelScene
            key={String(inside) + attempt}
            html={scene.html}
            config={scene.config}
            onPreviewImage={receivePicture}
            onPortraitMove={() => setImage("")}
            onUnavailable={() => {
              setImage("");
              setError(true);
            }}
          />
        ) : null}
      </View>
      {ready && !unavailable ? (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
            }}
          >
            <Ionicons
              name="swap-horizontal-outline"
              color={colors.brandStrong}
              size={18}
            />
            <Text
              style={{
                flexShrink: 1,
                textAlign: "center",
                fontSize: 13,
                lineHeight: 18,
                color: colors.muted,
              }}
            >
              {inside ? "Illustrative layers" : "Drag to rotate"}
            </Text>
            <Button
              size="sm"
              variant="outline"
              style={{ marginLeft: "auto" }}
              label={inside ? "Whole cake" : "See inside"}
              disabled={sharing}
              onPress={() => {
                setShareError(false);
                setReady(false);
                setImage("");
                setInside((value) => !value);
              }}
            />
          </View>
          <View
            style={{ flexDirection: stackActions ? "column" : "row", gap: 10 }}
          >
            <Button
              label={
                Platform.OS === "web" ? "Download picture" : "Share picture"
              }
              icon={
                <Ionicons
                  name={
                    Platform.OS === "web" ? "download-outline" : "share-outline"
                  }
                  size={17}
                  color="#FFF"
                />
              }
              style={stackActions ? undefined : { flex: 1 }}
              loading={sharing}
              disabled={sharing || !image}
              onPress={() => void share()}
            />
            <Button
              label="Send a gift card"
              variant="outline"
              style={stackActions ? undefined : { flex: 1 }}
              icon={
                <Ionicons
                  name="gift-outline"
                  color={colors.brandStrong}
                  size={16}
                />
              }
              disabled={sharing}
              onPress={onGift}
            />
          </View>
          {shareError ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: colors.muted }}
            >
              Couldn’t open sharing. Your picture is ready to try again.
            </Text>
          ) : null}
        </>
      ) : unavailable ? (
        <Button
          label="Try again"
          onPress={() => {
            setReady(false);
            setInside(false);
            setError(false);
            setAttempt((n) => n + 1);
            if (legacy && !details.data) void details.refetch();
          }}
        />
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: colors.muted, fontSize: 14 }}
        >
          Setting the lights and rendering your cake…
        </Text>
      )}
    </View>
  );
}
