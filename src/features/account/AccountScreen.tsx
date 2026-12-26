import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { clubApi } from "./club-api";
import { membershipCardPalette } from "./member-card";
import { customerApi } from "@/features/commerce/api";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/ui/Typography";
import { useAuth } from "@/auth/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { BakeryScene } from "./BakeryScene";
import { PinkSimbaPortrait } from "./PinkSimba";
import { PixelSimba } from "./PixelSimba";
import { BakeryArt } from "@/components/ui/BakeryArt";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import {
  CommerceBrowseHeader,
  Feedback,
  Screen,
  Section,
  useToast,
} from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { ProfileDetailsForm } from "./ProfileDetailsForm";
import { StorageSettings } from "./StorageSettings";
import { AppVersion } from "./AppVersion";
import { CelebrationTools } from "@/features/celebrations/ReviewPhotos";
import { SquashSwitch } from "@/components/ui/InteractionMotion";
import {
  selectWalkingSimba,
  selectSavedSlugs,
  usePreferences,
} from "@/features/commerce/store";
import { tokens } from "@/theme/tokens";
import { useTheme, useThemedStyles } from "@/theme/ThemeProvider";

const SUPPORT_PHONE = "tel:+254141248648";

const avatarChoices = [
  { id: "simba", label: "Pink Simba", tint: "#FFE1ED" },
  {
    id: "sparkles",
    label: "Sparkles",
    icon: "sparkles" as const,
    color: tokens.color.brandStrong,
    tint: "#FFF0F8",
  },
  {
    id: "heart",
    label: "Heart",
    icon: "heart" as const,
    color: "#BE375E",
    tint: "#FFF0F3",
  },
  {
    id: "balloon",
    label: "Balloon",
    icon: "balloon" as const,
    color: "#2475A8",
    tint: "#EEF7FF",
  },
  {
    id: "happy",
    label: "Happy face",
    icon: "happy" as const,
    color: "#7652A8",
    tint: "#F4F0FF",
  },
] as const;

type AccountLink = {
  id: string;
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: Href;
};

const celebrationLinks: AccountLink[] = [
  {
    id: "orders",
    title: "Your orders",
    detail: "Track Cake City orders on this device",
    icon: "receipt-outline",
    href: "/(tabs)/orders",
  },
  {
    id: "saved",
    title: "Saved cakes",
    detail: "Keep your shortlist close",
    icon: "heart-outline",
    href: "/favourites",
  },
  {
    id: "studio",
    title: "Cake studio",
    detail: "Shape a cake around their moment",
    icon: "color-palette-outline",
    href: "/(tabs)/custom",
  },
];

const supportLinks: AccountLink[] = [
  {
    id: "corporate",
    title: "Cake City for business",
    detail: "Company teams and celebration quotations",
    icon: "business-outline",
    href: "/corporate",
  },
  {
    id: "help",
    title: "Help and contact",
    detail: "Answers from Cake City",
    icon: "chatbubbles-outline",
    href: "/help",
  },
  {
    id: "privacy",
    title: "Privacy and terms",
    detail: "The details that matter",
    icon: "shield-checkmark-outline",
    href: "/legal",
  },
];

function Shortcut({
  icon,
  label,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count?: number;
  onPress: () => void;
}) {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  const art =
    icon === "heart-outline"
      ? "saved"
      : icon === "receipt-outline"
        ? "orders"
        : icon === "color-palette-outline"
          ? "designs"
          : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      android_ripple={{ color: colors.brandLight }}
      onPress={onPress}
      style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
    >
      {({ pressed }) => (
        <>
          <View style={styles.shortcutArt}>
            {art ? (
              <BakeryArt
                kind={art}
                size={28}
                pressed={pressed}
                delay={art === "saved" ? 0 : art === "orders" ? 110 : 220}
              />
            ) : (
              <Ionicons name={icon} size={20} color={colors.brandStrong} />
            )}
            {count !== undefined && count > 0 ? (
              <View
                style={[
                  styles.shortcutCount,
                  { backgroundColor: colors.brandLight },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "700",
                    color: colors.brandStrong,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {count > 99 ? "99+" : count}
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            style={[
              styles.shortcutLabel,
              { textAlign: "center", fontSize: 12 },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

function AccountRow({ link, badge }: { link: AccountLink; badge?: string }) {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={link.title}
      accessibilityHint={link.detail}
      onPress={() => router.push(link.href)}
      style={({ pressed }) => [styles.accountRow, pressed && styles.pressed]}
    >
      <View style={styles.accountRowIcon}>
        <Ionicons name={link.icon} size={17} color={colors.brandStrong} />
      </View>
      <View style={styles.accountRowCopy}>
        <Text style={styles.accountRowTitle}>{link.title}</Text>
        {badge || link.id === "addresses" ? (
          <Text style={styles.accountRowDetail} numberOfLines={2}>
            {badge ?? link.detail}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={15} color={colors.mutedSoft} />
    </Pressable>
  );
}

function ServiceTile({
  title,
  detail,
  icon,
  onPress,
}: {
  title: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.serviceTile, pressed && styles.pressed]}
    >
      <View style={styles.serviceIcon}>
        <Ionicons name={icon} size={21} color={colors.cocoa} />
      </View>
      <Text style={styles.serviceTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.serviceDetail} numberOfLines={2}>
        {detail}
      </Text>
    </Pressable>
  );
}

function WalkingSimbaSetting() {
  const { colors } = useTheme();
  const hasOwner = usePreferences((s) => !!s.owner);
  const enabled = usePreferences(selectWalkingSimba);
  const setEnabled = usePreferences((s) => s.setWalkingSimba);
  const hint = !hasOwner
    ? "Sign in to enable Simba on your navigation bar."
    : Platform.OS === "web"
      ? "Let Simba stroll along the bottom navigation bar."
      : "Tilt your phone on Home, Shop, Club or Orders.";
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        minHeight: 48,
        paddingTop: 7,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
      }}
    >
      <Ionicons
        name="paw-outline"
        size={18}
        color={enabled ? colors.brandStrong : colors.muted}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.ink }}>
          Walking Simba
        </Text>
        <Text style={{ fontSize: 12, lineHeight: 16, color: colors.muted }}>
          {hint}
        </Text>
      </View>
      <SquashSwitch
        testID="walking-simba-switch"
        disabled={!hasOwner}
        accessibilityLabel="Walking Simba on the bottom navigation bar"
        accessibilityHint={hint}
        value={enabled}
        onValueChange={setEnabled}
        trackColor={{ true: colors.action, false: colors.borderStrong }}
      />
    </View>
  );
}

function AppearanceSelector({ children }: { children?: React.ReactNode }) {
  const { colors, preference, setPreference, persistenceError } = useTheme();
  const styles = useThemedStyles(baseStyles);
  return (
    <View style={styles.appearancePanel}>
      <Text style={styles.profileDetailsTitle}>Appearance</Text>
      <Text style={styles.profileDetailsCopy}>
        Choose your look, or follow your device.
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="App appearance"
        style={styles.appearanceOptions}
      >
        {(
          [
            { value: "light", label: "Light", icon: "sunny-outline" },
            { value: "dark", label: "Dark", icon: "moon-outline" },
            {
              value: "system",
              label: "System",
              icon: "phone-portrait-outline",
            },
          ] as const
        ).map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${option.label} appearance`}
            accessibilityState={{ checked: preference === option.value }}
            aria-checked={preference === option.value}
            onPress={() => setPreference(option.value)}
            style={[
              styles.appearanceOption,
              preference === option.value && styles.appearanceSelected,
            ]}
          >
            <Ionicons
              name={option.icon}
              size={18}
              color={
                preference === option.value ? colors.brandStrong : colors.muted
              }
            />
            <Text
              style={[
                styles.shortcutLabel,
                {
                  color:
                    preference === option.value
                      ? colors.brandStrong
                      : colors.ink,
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {children}
      {persistenceError ? (
        <Text accessibilityRole="alert" style={styles.profileDetailsCopy}>
          Your look changed, but this device could not save it. Choose it again
          to retry.
        </Text>
      ) : null}
    </View>
  );
}

export function AccountScreen() {
  const styles = useThemedStyles(baseStyles);
  const { colors, isDark, highContrast } = useTheme();
  const [editingProfile, setEditingProfile] = useState(false);
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stackClub = width / fontScale < 360;
  const { customer, logout, restoring } = useAuth();
  const scrollY = useMemo(() => new Animated.Value(0), [customer?.id]);
  const lastOffset = useRef(0);
  useEffect(() => {
    lastOffset.current = 0;
    setEditingProfile(false);
  }, [scrollY]);
  const [avatarTop, setAvatarTop] = useState(90);
  const [stripHeight, setStripHeight] = useState(0);
  const [pinned, setPinned] = useState(false);
  // Use the measured hero so the handoff follows the artwork on rotation.
  const pinAt = avatarTop + 54;
  useEffect(() => {
    let last = lastOffset.current >= pinAt - 12;
    setPinned(last);
    const listener = scrollY.addListener(({ value }) => {
      lastOffset.current = value;
      const visible = value >= pinAt - 12;
      if (visible !== last) {
        last = visible;
        setPinned(visible);
      }
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, pinAt]);
  const membership = useQuery({
    queryKey: ["club", customer?.id, null],
    queryFn: ({ signal }) => clubApi.overview(signal),
    enabled: !!customer,
    staleTime: 60_000,
    retry: false,
  });
  const clubPalette = membership.data
    ? membershipCardPalette(membership.data.tier, Platform.OS, highContrast)
    : null;
  const addresses = useQuery({
    queryKey: ["addresses", customer?.id],
    queryFn: customerApi.addresses,
    enabled: !!customer,
    staleTime: 60_000,
    retry: false,
  });
  const defaultAddress =
    addresses.data?.find((value) => value.is_default) ?? addresses.data?.[0];
  const savedCount = usePreferences((state) => selectSavedSlugs(state).length);
  const avatar = usePreferences((state) =>
    customer ? state.profileAvatars?.[customer.id] : undefined,
  );
  const designCount = usePreferences(
    (state) => state.designs[customer?.id ?? "guest"]?.length ?? 0,
  );
  const setAvatar = usePreferences((state) => state.setProfileAvatar);
  const toast = useToast();

  async function choosePhoto() {
    if (!customer) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast("Allow photo access to choose a profile picture.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.72,
    });
    const asset = result.canceled ? undefined : result.assets?.[0];
    const photo = asset?.base64
      ? `data:image/jpeg;base64,${asset.base64}`
      : asset?.uri;
    if (!photo) return;
    setAvatar(customer.id, { kind: "photo", value: photo });
    toast("Profile photo updated everywhere in Cake City.");
  }

  async function callSupport() {
    try {
      await Linking.openURL(SUPPORT_PHONE);
    } catch {
      toast("Calling is unavailable on this device.");
    }
  }

  if (restoring) {
    return (
      <Screen
        header={
          <CommerceBrowseHeader brand={<BrandLogo header />} children={null} />
        }
      >
        <Feedback loading />
      </Screen>
    );
  }

  if (!customer) {
    return (
      <Screen
        header={
          <CommerceBrowseHeader brand={<BrandLogo header />} children={null} />
        }
      >
        <BakeryScene />
        <LinearGradient
          colors={
            isDark
              ? [colors.surface, colors.surface, colors.surface]
              : ["#FFFFFF", "#FFFFFF", "#FFFFFF"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.guestHero}
        >
          <View style={styles.guestIcon}>
            <Ionicons
              name="person-add-outline"
              size={29}
              color={colors.brandStrong}
            />
          </View>
          <Text style={styles.heroEyebrow}>CAKE CITY ACCOUNT</Text>
          <Text style={styles.guestTitle}>Your profile</Text>
          <Text style={styles.guestCopy}>
            Sign in to track orders, manage addresses and use your Club rewards.
          </Text>
          <View style={styles.guestActions}>
            <Button
              variant="secondary"
              label="Sign in"
              onPress={() => router.push("/sign-in")}
              style={styles.guestPrimaryAction}
            />
            <Button
              variant="primary"
              label="Create account"
              onPress={() => router.push("/register")}
              style={styles.guestOutlineAction}
            />
          </View>
        </LinearGradient>

        <View style={styles.deviceCard}>
          <View style={styles.deviceCardIcon}>
            <Ionicons
              name="heart-outline"
              size={22}
              color={colors.accentStrong}
            />
          </View>
          <View style={styles.deviceCardCopy}>
            <Text style={styles.deviceCardTitle}>Saved for later</Text>
            <Text style={styles.deviceCardText}>
              Find your favourite cakes and sketches here.
            </Text>
          </View>
        </View>

        <View style={styles.shortcutRail}>
          <Shortcut
            icon="heart-outline"
            label="Saved"
            onPress={() => router.push("/favourites")}
            count={savedCount}
          />
          <Shortcut
            icon="color-palette-outline"
            label="Sketches"
            onPress={() =>
              router.push({
                pathname: "/(tabs)/custom",
                params: { saved: String(Date.now()) },
              })
            }
            count={designCount}
          />
          <Shortcut
            icon="chatbubbles-outline"
            label="Need help?"
            onPress={() => router.push("/help")}
          />
        </View>
        <AppearanceSelector>
          <WalkingSimbaSetting />
        </AppearanceSelector>
        <StorageSettings />
        <Section title="Your essentials" />
        <View
          style={[
            styles.accountList,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {celebrationLinks
            .filter((link) => link.id === "orders")
            .map((link) => (
              <AccountRow key={link.id} link={link} />
            ))}
          <AccountRow
            link={{
              id: "branches",
              title: "Find a bakery",
              detail: "Cake City locations and contact details",
              icon: "location-outline",
              href: "/branches",
            }}
          />
          <AccountRow
            link={supportLinks.find((link) => link.id === "privacy")!}
          />
        </View>
      </Screen>
    );
  }

  const firstName =
    customer.first_name?.trim() ||
    (customer.last_name?.trim() ? "" : "My profile");
  const selectedAvatar = !avatar
    ? "simba"
    : avatar.kind === "preset"
      ? avatar.value
      : null;

  return (
    <Screen
      scroll={false}
      header={
        <CommerceBrowseHeader brand={<BrandLogo header />} children={null} />
      }
    >
      <View style={{ flex: 1, overflow: "hidden" }}>
        <Animated.ScrollView
          key={customer.id}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: Platform.OS !== "web" },
          )}
          scrollEventThrottle={16}
          directionalLockEnabled
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            alignSelf: "center",
            maxWidth: 640,
            width: "100%",
            paddingHorizontal: 16,
            paddingTop: 4,
            gap: 14,
            paddingBottom: insets.bottom + 96,
          }}
        >
          <View
            accessibilityElementsHidden={pinned}
            importantForAccessibility={pinned ? "no-hide-descendants" : "auto"}
            style={{ gap: 10 }}
          >
            <BakeryScene />
            <View
              style={styles.memberHero}
              onLayout={(event) => setAvatarTop(event.nativeEvent.layout.y)}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose your profile photo"
                onPress={() => void choosePhoto()}
                style={({ pressed }) => [
                  styles.avatarPressable,
                  pressed && styles.pressed,
                ]}
              >
                <ProfileAvatar size={78} portrait />
                <View
                  style={[
                    styles.editBadge,
                    {
                      backgroundColor: colors.action,
                      borderColor: colors.surface,
                    },
                  ]}
                >
                  <Ionicons name="camera" size={14} color={colors.onAction} />
                </View>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Profile settings"
                accessibilityState={{ expanded: editingProfile }}
                onPress={() => setEditingProfile(true)}
                style={({ pressed }) => [
                  styles.editProfile,
                  {
                    backgroundColor: pressed
                      ? colors.surfaceRaised
                      : colors.surface,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="pencil-outline" size={15} color={colors.ink} />
                <Text
                  style={{ color: colors.ink, fontSize: 13, fontWeight: "600" }}
                >
                  Edit profile
                </Text>
              </Pressable>
            </View>
            <View style={styles.memberHeroCopy}>
              <Text accessibilityRole="header" style={styles.memberName}>
                {[firstName, customer.last_name?.trim()]
                  .filter(Boolean)
                  .join(" ")}
              </Text>
              <Text style={styles.memberEmail} numberOfLines={2} selectable>
                {customer.email}
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              "Open Cake City Club" +
              (membership.data
                ? ", " +
                  membership.data.tier +
                  " membership, " +
                  membership.data.points +
                  " points"
                : "")
            }
            onPress={() => router.push("/(tabs)/loyalty")}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <LinearGradient
              locations={clubPalette?.locations}
              colors={
                clubPalette?.gradient ?? [colors.brandLight, colors.brandLight]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.clubPreview}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <View
                  key={n}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: 36 - n * 8,
                    top: -50 - n * 8,
                    width: 130 + n * 16,
                    height: 130 + n * 16,
                    borderRadius: 95,
                    borderWidth: 1,
                    borderColor: clubPalette?.ink ?? colors.brandStrong,
                    opacity: 0.07,
                  }}
                />
              ))}
              <View style={styles.clubPreviewCopy}>
                <Text
                  style={[
                    styles.clubPreviewTitle,
                    { color: clubPalette?.ink ?? colors.ink },
                  ]}
                >
                  Cake City Club
                </Text>
                <View
                  style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
                >
                  <Ionicons
                    name="ribbon-outline"
                    size={16}
                    color={clubPalette?.accent ?? colors.brandStrong}
                  />
                  <Text
                    style={[
                      styles.clubPreviewText,
                      { color: clubPalette?.muted ?? colors.muted },
                    ]}
                  >
                    {membership.data
                      ? membership.data.tier + " member"
                      : "View membership"}
                  </Text>
                </View>
              </View>
              {membership.data ? (
                <Text
                  style={{
                    color: clubPalette?.ink ?? colors.ink,
                    fontSize: 20,
                    letterSpacing: -0.4,
                    fontWeight: "700",
                    flexShrink: 1,
                  }}
                >
                  {membership.data.points.toLocaleString()}{" "}
                  <Text style={{ fontSize: 13 }}>pts</Text>
                </Text>
              ) : null}
              <Ionicons
                name="chevron-forward"
                size={17}
                color={clubPalette?.ink ?? colors.ink}
              />
            </LinearGradient>
            <PixelSimba animate={!pinned && !editingProfile} />
          </Pressable>

          <View style={{ gap: 9 }}>
            <View style={styles.shortcutRail}>
              <Shortcut
                icon="heart-outline"
                label="Saved"
                onPress={() => router.push("/favourites")}
                count={savedCount}
              />
              <Shortcut
                icon="receipt-outline"
                label="Orders"
                onPress={() => router.push("/(tabs)/orders")}
              />
              <Shortcut
                icon="color-palette-outline"
                label="Designs"
                onPress={() =>
                  router.push({
                    pathname: "/(tabs)/custom",
                    params: { saved: String(Date.now()) },
                  })
                }
                count={designCount}
              />
            </View>

            <BottomSheet
              visible={editingProfile}
              title="Edit profile"
              onClose={() => setEditingProfile(false)}
            >
              <>
                <View style={styles.avatarPanel}>
                  <View style={styles.avatarPanelHeading}>
                    <ProfileAvatar size={56} portrait />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text numberOfLines={1} style={styles.avatarPanelTitle}>
                        {firstName} {customer.last_name}
                      </Text>
                      <Text style={styles.avatarPanelCopy}>
                        Choose an avatar or photo
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose a profile photo"
                      onPress={() => void choosePhoto()}
                      style={({ pressed }) => [
                        styles.photoButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name="images-outline"
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text style={styles.photoButtonText}>Photo</Text>
                    </Pressable>
                  </View>
                  <View style={styles.avatarChoices}>
                    {avatarChoices.map((choice) => {
                      const selected = selectedAvatar === choice.id;
                      return (
                        <Pressable
                          key={choice.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Use ${choice.label} avatar`}
                          accessibilityState={{ selected }}
                          aria-selected={selected}
                          onPress={() => {
                            setAvatar(customer.id, {
                              kind: "preset",
                              value: choice.id,
                            });
                            toast("Avatar updated.");
                          }}
                          style={({ pressed }) => [
                            styles.avatarChoice,
                            { backgroundColor: choice.tint },
                            selected && styles.avatarChoiceSelected,
                            pressed && styles.pressed,
                          ]}
                        >
                          {choice.id === "simba" ? (
                            <PinkSimbaPortrait size={39} />
                          ) : (
                            <Ionicons
                              name={choice.icon!}
                              size={22}
                              color={choice.color}
                            />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <ProfileDetailsForm key={customer.id} customer={customer} />
              </>
            </BottomSheet>
            <Text accessibilityRole="header" style={styles.groupTitle}>
              My account
            </Text>
            <View
              style={[
                styles.accountList,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <AccountRow
                link={{
                  id: "addresses",
                  title: "My addresses",
                  href: "/addresses",
                  icon: "location-outline",
                  detail: defaultAddress
                    ? [
                        defaultAddress.line1,
                        defaultAddress.area,
                        defaultAddress.city,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : addresses.isPending
                      ? "Loading addresses"
                      : addresses.isError
                        ? "Open address book"
                        : "Add a delivery address",
                }}
              />
              {["rider", "driver"].includes(customer.role) ? (
                <AccountRow
                  link={{
                    id: "rider",
                    title: "Your deliveries",
                    detail: "Assigned collections and delivery updates",
                    icon: "bicycle-outline",
                    href: "/rider",
                  }}
                />
              ) : null}
              {[
                "admin",
                "staff",
                "ecommerce_manager",
                "production",
                "head_chef",
              ].includes(customer.role) ? (
                <AccountRow
                  link={{
                    id: "kitchen",
                    title: "Kitchen",
                    detail: "Production assignments and readiness",
                    icon: "restaurant-outline",
                    href: "/kitchen",
                  }}
                />
              ) : null}
              {[
                "admin",
                "staff",
                "ecommerce_manager",
                "dispatch",
                "branch_dispatch",
                "branch_manager",
              ].includes(customer.role) ? (
                <AccountRow
                  link={{
                    id: "dispatch",
                    title: "Dispatch",
                    detail: "Allocate riders and follow deliveries",
                    icon: "navigate-outline",
                    href: "/dispatch",
                  }}
                />
              ) : null}
              <AccountRow
                link={{
                  id: "billing",
                  title: "Billing details",
                  detail:
                    "Save your contact and billing address before checkout",
                  icon: "card-outline",
                  href: "/billing-details",
                }}
              />
              <AccountRow
                link={{
                  id: "requests",
                  title: "Your requests",
                  detail: "Custom cakes, quotes and support replies",
                  icon: "chatbox-ellipses-outline",
                  href: "/requests",
                }}
              />
            </View>

            <CelebrationTools />
            <AppearanceSelector>
              <WalkingSimbaSetting />
            </AppearanceSelector>
            <StorageSettings />
            <AccountRow
              link={{
                id: "account-privacy",
                title: "Privacy & account",
                detail: "Download your data or delete your account",
                icon: "shield-checkmark-outline",
                href: "/account-privacy",
              }}
            />
            <Text accessibilityRole="header" style={styles.groupTitle}>
              Help &amp; services
            </Text>
            <View
              style={[
                styles.accountList,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {[
                "admin",
                "staff",
                "ecommerce_manager",
                "finance",
                "executive",
                "analyst",
              ].includes(customer.role) ? (
                <AccountRow
                  link={{
                    id: "app-commerce",
                    title: "App commerce & sales",
                    detail:
                      "Product availability, orders and channel reporting",
                    icon: "stats-chart-outline",
                    href: "/commerce-operations",
                  }}
                />
              ) : null}
              {customer.role === "staff" || customer.role === "admin" ? (
                <AccountRow
                  link={{
                    id: "campaign-studio",
                    title: "Campaign Studio",
                    detail: "Stories, offers and cake photography",
                    icon: "color-palette-outline",
                    href: "/campaign-studio",
                  }}
                />
              ) : null}
              {customer.role !== "customer" ? (
                <AccountRow
                  link={{
                    id: "command-center",
                    title: "Command Center",
                    detail: "Team requests, quotations and audit",
                    icon: "grid-outline",
                    href: "/command-center",
                  }}
                />
              ) : null}
              {supportLinks.map((link) => (
                <AccountRow key={link.id} link={link} />
              ))}
              <AccountRow
                link={{
                  id: "password",
                  title: "Reset password",
                  detail: "Keep your account secure",
                  icon: "lock-closed-outline",
                  href: "/forgot-password",
                }}
              />
            </View>
            <Button
              variant="outline"
              label="Sign out"
              icon={
                <Ionicons
                  name="log-out-outline"
                  size={18}
                  color={colors.brandStrong}
                />
              }
              onPress={async () => {
                try {
                  await logout();
                  toast("You have been signed out.");
                } catch {
                  toast("Unable to clear your session. Try again.");
                }
              }}
            />
            {Platform.OS !== "web" ? <AppVersion /> : null}
          </View>
        </Animated.ScrollView>
        <Animated.View
          testID="profile-pinned-identity"
          onLayout={({ nativeEvent }) =>
            setStripHeight(Math.ceil(nativeEvent.layout.height))
          }
          pointerEvents={pinned ? "auto" : "none"}
          accessibilityElementsHidden={!pinned}
          importantForAccessibility={pinned ? "auto" : "no-hide-descendants"}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            backgroundColor: colors.background,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.border,
            // Slide the opaque row in as the original photo leaves the viewport.
            // Text stays crisp even when scrolling very slowly.
            transform: [
              {
                translateY: scrollY.interpolate({
                  inputRange: [pinAt - 72, pinAt],
                  outputRange: [-(stripHeight || 256), 0],
                  extrapolate: "clamp",
                }),
              },
            ],
          }}
        >
          <View style={styles.compactMemberHero}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose your profile photo"
              onPress={() => void choosePhoto()}
              style={({ pressed }) => [
                styles.compactAvatarPressable,
                pressed && styles.pressed,
              ]}
            >
              <ProfileAvatar size={52} portrait />
              <View
                style={[
                  styles.compactEditBadge,
                  {
                    backgroundColor: colors.action,
                    borderColor: colors.surface,
                  },
                ]}
              >
                <Ionicons name="camera" size={11} color={colors.onAction} />
              </View>
            </Pressable>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: stackClub ? "column" : "row",
                alignItems: stackClub ? "flex-start" : "center",
                gap: stackClub ? 3 : 10,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit profile"
                accessibilityState={{ expanded: editingProfile }}
                onPress={() => setEditingProfile(true)}
                style={({ pressed }) => [
                  { minHeight: 44, justifyContent: "center", maxWidth: "100%" },
                  !stackClub && { flex: 1, minWidth: 0 },
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={{ flexDirection: "row", gap: 5, alignItems: "center" }}
                >
                  <Text
                    accessibilityRole="header"
                    numberOfLines={1}
                    style={styles.compactMemberName}
                  >
                    {[firstName, customer.last_name?.trim()]
                      .filter(Boolean)
                      .join(" ")}
                  </Text>
                  <Ionicons
                    name="pencil-outline"
                    size={13}
                    color={colors.muted}
                  />
                </View>
                <Text numberOfLines={1} style={styles.compactMemberEmail}>
                  {customer.email}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  "Open Cake City Club" +
                  (membership.data
                    ? ", " +
                      membership.data.tier +
                      " membership, " +
                      membership.data.points +
                      " points"
                    : "")
                }
                onPress={() => router.push("/(tabs)/loyalty")}
                style={({ pressed }) => [
                  {
                    minHeight: 44,
                    maxWidth: stackClub ? "100%" : "47%",
                    justifyContent: "center",
                  },
                  pressed && styles.pressed,
                ]}
              >
                <LinearGradient
                  locations={clubPalette?.locations}
                  colors={
                    clubPalette?.gradient ?? [
                      colors.brandLight,
                      colors.brandLight,
                    ]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.compactClubPreview}
                >
                  <Ionicons
                    name="ribbon"
                    size={16}
                    color={clubPalette?.ink ?? colors.brandStrong}
                  />
                  <View style={{ flexShrink: 1 }}>
                    <Text
                      style={{
                        color: clubPalette?.ink ?? colors.brandStrong,
                        fontSize: 11,
                        fontWeight: "600",
                      }}
                    >
                      {membership.data
                        ? membership.data.tier + " Club"
                        : "Cake City Club"}
                    </Text>
                    {membership.data ? (
                      <Text
                        style={{
                          fontVariant: ["tabular-nums"],
                          color: clubPalette?.ink ?? colors.ink,
                          fontSize: 14,
                          fontWeight: "700",
                        }}
                      >
                        {membership.data.points.toLocaleString()} pts
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={12}
                    color={clubPalette?.ink ?? colors.brandStrong}
                  />
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Screen>
  );
}

const baseStyles = StyleSheet.create({
  appearancePanel: {
    gap: 6,
    padding: 11,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  appearanceOptions: { flexDirection: "row", gap: 8 },
  appearanceOption: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.background,
  },
  appearanceSelected: {
    borderColor: tokens.color.brandStrong,
    backgroundColor: tokens.color.brandLight,
  },
  guestHero: {
    gap: 11,
    padding: 21,
    borderRadius: 28,
    overflow: "hidden",
    ...tokens.shadow.floating,
  },
  guestIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.32)",
  },
  heroEyebrow: {
    color: tokens.color.brandStrong,
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 1.35,
  },
  guestTitle: {
    color: tokens.color.cocoa,
    fontSize: 25,
    lineHeight: 30,
    fontWeight: "900",
  },
  guestCopy: { color: tokens.color.muted, fontSize: 13, lineHeight: 19 },
  guestActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  guestPrimaryAction: { flex: 1 },
  guestOutlineAction: {
    flex: 1,
    borderColor: "rgba(255,255,255,0.78)",
    backgroundColor: tokens.color.brandStrong,
  },
  deviceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 15,
    borderRadius: 20,
    backgroundColor: tokens.color.accentLight,
  },
  deviceCardIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  deviceCardCopy: { flex: 1, gap: 2 },
  deviceCardTitle: { color: tokens.color.ink, fontSize: 14, fontWeight: "900" },
  deviceCardText: {
    color: tokens.color.accentStrong,
    fontSize: 11.5,
    lineHeight: 17,
  },
  memberHero: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    marginTop: -50,
  },
  avatarPressable: {
    position: "relative",
    padding: 4,
    borderRadius: 46,
    backgroundColor: tokens.color.surface,
  },
  editBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 29,
    height: 29,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: tokens.color.surface,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.color.action,
  },
  memberHeroCopy: { gap: 3, paddingHorizontal: 6 },
  memberName: {
    color: tokens.color.ink,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "700",
    letterSpacing: -0.85,
  },
  memberEmail: { color: tokens.color.muted, fontSize: 14, lineHeight: 20 },
  editProfile: {
    minHeight: 44,
    paddingHorizontal: 15,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  clubPreview: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderRadius: 17,
    overflow: "hidden",
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  clubPreviewCopy: { gap: 4, flex: 1, minWidth: 0 },
  clubPreviewTitle: { fontSize: 17, letterSpacing: -0.3, fontWeight: "700" },
  clubPreviewText: { fontSize: 13, fontWeight: "500" },
  compactMemberHero: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 640,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 16,
  },
  compactAvatarPressable: {
    position: "relative",
    padding: 2,
    borderRadius: 30,
    backgroundColor: tokens.color.surface,
  },
  compactEditBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  compactMemberName: {
    color: tokens.color.ink,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
    letterSpacing: -0.45,
    flexShrink: 1,
  },
  compactMemberEmail: {
    color: tokens.color.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  compactClubPreview: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    overflow: "hidden",
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
  },
  shortcutRail: {
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
    padding: 2,
  },
  shortcut: {
    flex: 1,
    minWidth: 0,
    borderRadius: 15,
    overflow: "hidden",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  shortcutArt: {
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
  },
  shortcutCount: {
    position: "absolute",
    top: 0,
    left: 23,
    minWidth: 17,
    minHeight: 17,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutLabel: { color: tokens.color.ink, fontWeight: "600", fontSize: 12 },
  groupTitle: {
    color: tokens.color.ink,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.45,
    paddingLeft: 4,
    marginTop: 2,
  },
  profileDetailsTitle: {
    color: tokens.color.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  profileDetailsCopy: { color: tokens.color.muted, fontSize: 11 },
  avatarPanel: {
    gap: 11,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
  },
  avatarPanelHeading: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatarPanelTitle: {
    color: tokens.color.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  avatarPanelCopy: {
    color: tokens.color.muted,
    fontSize: 11.5,
    lineHeight: 16,
  },
  photoButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: 13,
    backgroundColor: tokens.color.cocoa,
  },
  photoButtonText: { color: "#FFFFFF", fontSize: 11.5, fontWeight: "900" },
  avatarChoices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  avatarChoice: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "transparent",
  },
  avatarChoiceSelected: { borderColor: tokens.color.brandStrong },
  accountList: {
    overflow: "hidden",
    backgroundColor: tokens.color.surface,
    borderWidth: 1,
    borderColor: tokens.color.border,
    borderRadius: 18,
    paddingHorizontal: 11,
  },
  accountRow: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: tokens.color.border,
  },
  accountRowIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: tokens.color.brandLight,
    alignItems: "center",
    justifyContent: "center",
  },
  accountRowCopy: { flex: 1, minWidth: 0, gap: 1 },
  accountRowTitle: {
    color: tokens.color.ink,
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 19,
  },
  accountRowDetail: { color: tokens.color.muted, fontSize: 12, lineHeight: 16 },
  serviceGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  serviceTile: {
    width: "48.5%",
    minHeight: 130,
    gap: 6,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: tokens.color.border,
    backgroundColor: tokens.color.surface,
  },
  serviceIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: tokens.color.violetLight,
  },
  serviceTitle: { color: tokens.color.ink, fontSize: 12.5, fontWeight: "900" },
  serviceDetail: { color: tokens.color.muted, fontSize: 10.5, lineHeight: 15 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
});
