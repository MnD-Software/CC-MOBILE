import { CompactTabs } from "@/components/ui/CompactTabs";
import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { LoadingBar } from "@/components/ui/LoadingBar";
import { MessageSurface } from "@/components/ui/MessageSurface";
import { TypingScrollView } from "@/components/ui/TypingScrollView";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useEffect, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/Input";
import {
  Platform,
  useWindowDimensions,
  Pressable,
  KeyboardAvoidingView,
  StyleSheet,
  TextInput,
  Text as NativeText,
  View,
  type TextProps,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { BrandLogo } from "@/components/BrandLogo";
import {
  nextStop,
  pickupHold,
  matchesTrip,
  timing,
  tripDeadline,
  tripGuide,
  dispatchOrder,
} from "./rider-guide";
import type { OdooTrip, OdooStop } from "./odoo-rider-api";

type Icon = keyof typeof Ionicons.glyphMap;
export const riderMoney = (value: number) =>
  `KES ${value.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

export function useRiderColors() {
  const { colors, isDark } = useTheme();
  return {
    ...colors,
    canvas: colors.background,
    panel: colors.surface,
    line: colors.border,
    quiet: isDark ? colors.surfaceRaised : "#F0F1F5",
    title: isDark ? colors.ink : "#24242A",
    secondary: isDark ? colors.muted : "#65656C",
  };
}

/** Operational screens use the platform's UI typeface at every size. */
export function RiderText({ style, ...props }: TextProps) {
  const c = useRiderColors();
  return (
    <NativeText
      {...props}
      style={[
        s.body,
        {
          color: c.title,
          fontFamily: Platform.OS === "ios" ? "System" : undefined,
        },
        style,
      ]}
    />
  );
}

export function RiderShell({
  alert,
  scrollKey,
  children,
  name,
  portrait,
  onProfile,
  onSignOut,
  signingOut,
}: {
  alert?: ReactNode;
  scrollKey?: string;
  children: ReactNode;
  name?: string;
  portrait?: ReactNode;
  onProfile?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
}) {
  const c = useRiderColors();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const compact = width - insets.left - insets.right < 375 || fontScale > 1.2;
  return (
    <View
      style={[
        s.shell,
        {
          backgroundColor: c.canvas,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View
        style={[
          s.topbar,
          compact && { paddingHorizontal: 12 },
          { backgroundColor: c.panel, borderBottomColor: c.line },
        ]}
      >
        <View style={[s.topbarInner, compact && { minHeight: 62 }]}>
          <View style={s.brandRow}>
            <BrandLogo width={compact ? 72 : 87} />
            {(!compact || fontScale <= 1.2) && (
              <>
                <View style={[s.brandDivider, { backgroundColor: c.line }]} />
                <RiderText style={[s.small, { color: c.secondary }]}>
                  DELIVERIES
                </RiderText>
              </>
            )}
          </View>
          {name ? (
            <View style={s.row}>
              <Pressable
                accessibilityLabel={`Rider profile, signed in as ${name}`}
                accessibilityRole="button"
                hitSlop={6}
                onPress={onProfile}
                style={[s.avatar, { backgroundColor: c.quiet }]}
              >
                {portrait ?? (
                  <RiderText style={s.avatarText}>
                    {name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase()}
                  </RiderText>
                )}
              </Pressable>
              <RiderIconButton
                icon="log-out-outline"
                label="Sign out"
                onPress={onSignOut}
                disabled={signingOut}
              />
            </View>
          ) : null}
        </View>
      </View>
      {alert}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TypingScrollView
          key={scrollKey}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            s.content,
            compact && { paddingHorizontal: 12, gap: 10, paddingTop: 10 },
            { paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
        >
          {children}
        </TypingScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function RiderIconButton({
  icon,
  label,
  onPress,
  disabled,
  loading,
}: {
  icon: Icon;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const c = useRiderColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: !!disabled || !!loading,
        busy: !!loading,
      }}
      aria-busy={!!loading}
      disabled={disabled || loading}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [
        s.iconButton,
        {
          backgroundColor: pressed ? c.quiet : "transparent",
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      {loading ? (
        <CakeCityLoader size="small" color={c.action} />
      ) : (
        <Ionicons name={icon} size={21} color={c.title} />
      )}
    </Pressable>
  );
}

export function RiderButton({
  label,
  onPress,
  disabled,
  loading,
  variant = "primary",
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "outline" | "ghost" | "secondary";
  icon?: Icon;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useRiderColors();
  const primary = variant === "primary";
  const color = primary ? c.onAction : c.title;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: !!disabled || !!loading,
        busy: !!loading,
      }}
      aria-disabled={!!disabled || !!loading}
      aria-busy={!!loading}
      disabled={disabled || loading}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor: primary
            ? c.action
            : variant === "ghost"
              ? "transparent"
              : c.panel,
          borderColor: primary
            ? c.action
            : variant === "ghost"
              ? "transparent"
              : c.line,
          opacity: disabled || loading ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <CakeCityLoader size="small" color={color} />
      ) : icon ? (
        <Ionicons name={icon} size={18} color={color} />
      ) : null}
      <RiderText style={[s.buttonLabel, { color }]}>{label}</RiderText>
      {primary && !loading ? (
        <Ionicons name="arrow-forward" size={18} color={color} />
      ) : null}
    </Pressable>
  );
}

export function RiderInput({
  label,
  ...props
}: TextInputProps & { label: string }) {
  return <Input {...props} label={label} />;
}

export function RiderNotice({
  message,
  error = false,
}: {
  message: string;
  error?: boolean;
}) {
  const c = useRiderColors();
  return (
    <MessageSurface
      accessibilityRole={error ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={s.notice}
    >
      <Ionicons
        name={error ? "alert-circle-outline" : "information-circle-outline"}
        color={error ? c.error : c.secondary}
        size={18}
      />
      <RiderText
        style={[s.note, { flex: 1, color: error ? c.error : c.secondary }]}
      >
        {message}
      </RiderText>
    </MessageSurface>
  );
}

export function RiderFeedback({
  loading,
  error,
  onRetry,
}: {
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
}) {
  const c = useRiderColors();
  if (loading) return <LoadingBar label="Loading deliveries" />;
  return (
    <View style={{ gap: 12 }}>
      <RiderNotice
        error
        message={
          error instanceof Error
            ? error.message
            : "Unable to load this information. Please try again."
        }
      />
      {onRetry ? (
        <RiderButton label="Try again" variant="outline" onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function RiderSection({
  title,
  children,
  defaultOpen = false,
  retain = false,
  icon = "options-outline",
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  retain?: boolean;
  icon?: Icon;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [visited, setVisited] = useState(defaultOpen);
  const c = useRiderColors();
  return (
    <View
      style={[s.section, { backgroundColor: c.panel, borderColor: c.line }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => {
          setVisited(true);
          setOpen(!open);
        }}
        style={({ pressed }) => [
          s.sectionTrigger,
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Ionicons name={icon} size={19} color={c.secondary} />
        <RiderText style={[s.sectionLabel, { flex: 1 }]}>{title}</RiderText>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={17}
          color={c.secondary}
        />
      </Pressable>
      {open || (retain && visited) ? (
        <View
          style={[
            s.sectionBody,
            { borderTopColor: c.line, display: open ? "flex" : "none" },
          ]}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

export function RiderHeading({
  title,
  caption,
  action,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
}) {
  const c = useRiderColors();
  return (
    <View style={[s.between, { alignItems: "flex-start" }]}>
      <View style={{ flex: 1, gap: 5 }}>
        {caption ? (
          <RiderText style={[s.caption, { color: c.secondary }]}>
            {caption}
          </RiderText>
        ) : null}
        <RiderText accessibilityRole="header" style={s.title}>
          {title}
        </RiderText>
      </View>
      {action}
    </View>
  );
}

export function RiderNavigation({
  page,
  onChange,
}: {
  page: "trips" | "earnings";
  onChange: (page: "trips" | "earnings") => void;
}) {
  return (
    <CompactTabs<"trips" | "earnings">
      label="Rider dashboard"
      value={page}
      onChange={onChange}
      items={[
        {
          id: "trips",
          label: "My trips",
          icon: "navigate-outline",
          activeIcon: "navigate",
        },
        {
          id: "earnings",
          label: "Earnings",
          icon: "wallet-outline",
          activeIcon: "wallet",
        },
      ]}
    />
  );
}

export function RiderFilters({
  scope,
  onChange,
}: {
  scope: string;
  onChange: (scope: string) => void;
}) {
  return (
    <CompactTabs
      label="Filter trips"
      value={scope}
      onChange={onChange}
      items={[
        { id: "live", label: "Active" },
        { id: "upcoming", label: "Upcoming" },
        { id: "past", label: "Completed" },
      ]}
    />
  );
}

export function RiderStatus({
  state,
  accepted,
}: {
  state: string;
  accepted?: boolean;
}) {
  const c = useRiderColors();
  const active = ["started", "en_route"].includes(state);
  const complete = state === "done";
  const failed = state === "failed";
  const color = active || complete ? c.success : failed ? c.error : c.secondary;
  const label =
    (
      {
        sent: accepted ? "Accepted" : "Assigned",
        started: "On the road",
        done: "Completed",
        planned: "Pending",
        en_route: "En route",
        failed: "Not delivered",
      } as Record<string, string>
    )[state] ?? state.replace(/_/g, " ");
  return (
    <View
      style={[
        s.status,
        {
          backgroundColor:
            active || complete
              ? c.successLight
              : failed
                ? c.errorLight
                : c.quiet,
        },
      ]}
    >
      <View style={[s.dot, { backgroundColor: color }]} />
      <RiderText style={[s.statusText, { color }]}>{label}</RiderText>
    </View>
  );
}

export function tripDate(value: string) {
  const date = new Date(value + "T12:00:00+03:00");
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : value;
}

const distance = (km: number) =>
  `${km.toLocaleString("en-KE", { maximumFractionDigits: 1 })} km`;

export function dispatchDistance(trip: OdooTrip) {
  if (
    !trip.stops ||
    trip.stops.length !== trip.stop_count ||
    trip.stop_count === 0 ||
    trip.stops.some(
      (stop) => !Number.isFinite(stop.quoted_km) || stop.quoted_km < 0,
    )
  )
    return null;
  return trip.stops.reduce((total, stop) => total + stop.quoted_km, 0);
}

export function RiderRefreshStatus({
  fetching,
  updatedAt,
}: {
  fetching: boolean;
  updatedAt: number;
}) {
  const c = useRiderColors();
  return (
    <RiderText
      accessibilityLiveRegion="polite"
      style={[s.note, { color: c.secondary }]}
    >
      {fetching
        ? "Checking for updates…"
        : updatedAt
          ? `Updated ${new Date(updatedAt).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })}`
          : "Waiting for updates"}
    </RiderText>
  );
}

export function RiderGuide({
  trip,
  now = Date.now(),
}: {
  trip: OdooTrip;
  now?: number;
}) {
  const c = useRiderColors();
  if (trip.state === "done") return null;
  const time = timing(tripDeadline(trip), now);
  const urgent = time && time.level !== "scheduled";
  const color = urgent
    ? time.level === "late"
      ? c.error
      : c.warning
    : c.action;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        gap: 10,
        borderRadius: 14,
        backgroundColor: urgent
          ? time.level === "late"
            ? c.errorLight
            : c.warningLight
          : c.surfaceTint,
      }}
    >
      <Ionicons
        name={
          urgent
            ? "alarm-outline"
            : trip.state === "started"
              ? "navigate-outline"
              : "cube-outline"
        }
        size={21}
        color={color}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <RiderText style={{ fontSize: 12, fontWeight: "700", color }}>
          {time ? "Next step · " + time.label : "Next step"}
        </RiderText>
        <RiderText style={{ fontSize: 14, fontWeight: "600", lineHeight: 19 }}>
          {tripGuide(trip)}
        </RiderText>
      </View>
    </View>
  );
}
export function RiderTripCard({
  trip,
  onPress,
  featured = false,
  showPay,
  now = Date.now(),
}: {
  trip: OdooTrip;
  onPress: () => void;
  featured?: boolean;
  showPay: boolean;
  now?: number;
}) {
  const c = useRiderColors();
  const done = trip.state === "done";
  const next = nextStop(trip);
  const started = trip.state === "started";
  const time = timing(tripDeadline(trip), now);
  const hold = pickupHold(trip);
  const warning = time && time.level !== "scheduled";
  const tone =
    warning && time.level === "late"
      ? c.error
      : warning || hold
        ? c.warning
        : c.brandStrong;
  const distanceKm = dispatchDistance(trip);
  const progress =
    trip.stop_count > 0
      ? Math.min(1, Math.max(0, trip.done_count / trip.stop_count))
      : 0;
  const place =
    started && next
      ? next.destination || next.name
      : trip.origin || "Pickup details in trip";
  const action = done
    ? "View summary"
    : started
      ? "Continue trip"
      : trip.accepted
        ? "View pickup"
        : "Review trip";
  const subtitle = hold
    ? hold.count +
      (hold.count === 1
        ? " order awaiting release"
        : " orders awaiting release")
    : started && next
      ? "From " + (trip.origin || "pickup")
      : !done && next
        ? "To " + (next.destination || next.name)
        : trip.stop_count + (trip.stop_count === 1 ? " stop" : " stops");
  const label =
    started && next
      ? "Next stop " + ((trip.stops?.indexOf(next) ?? 0) + 1)
      : done
        ? "Route from"
        : "Pickup";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        action,
        trip.name,
        label,
        place,
        subtitle,
        tripDate(trip.date),
        trip.slot,
        time?.label,
        trip.done_count + " of " + trip.stop_count + " stops complete",
      ]
        .filter(Boolean)
        .join(", ")}
      onPress={onPress}
      style={({ pressed }) => [
        s.tripCard,
        {
          backgroundColor: pressed ? c.quiet : c.panel,
          borderColor: featured ? c.brandStrong : c.line,
          gap: 10,
        },
      ]}
    >
      <View style={s.between}>
        <RiderStatus state={trip.state} accepted={trip.accepted} />
        <RiderText style={[s.note, { flexShrink: 1, color: c.secondary }]}>
          {trip.name}
        </RiderText>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            backgroundColor: hold ? c.warningLight : c.surfaceTint,
            borderRadius: 13,
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons
            name={
              hold
                ? "time-outline"
                : done
                  ? "checkmark-done-outline"
                  : started
                    ? "navigate"
                    : "storefront-outline"
            }
            size={20}
            color={hold ? c.warning : c.brandStrong}
          />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <RiderText
            style={[s.note, { fontWeight: "600", color: c.secondary }]}
          >
            {label}
          </RiderText>
          <RiderText style={s.routeTitle} numberOfLines={2}>
            {place}
          </RiderText>
          <RiderText
            style={[s.note, { color: hold ? c.warning : c.secondary }]}
            numberOfLines={2}
          >
            {subtitle}
          </RiderText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.secondary} />
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <Ionicons name="calendar-outline" size={14} color={c.secondary} />
        <RiderText style={[s.note, { color: c.title, flexShrink: 1 }]}>
          {[tripDate(trip.date), trip.slot].filter(Boolean).join(" · ")}
        </RiderText>
        {warning ? (
          <RiderText style={[s.note, { fontWeight: "700", color: tone }]}>
            {time.label}
          </RiderText>
        ) : null}
      </View>
      {started && trip.stop_count > 0 ? (
        <View
          accessibilityRole="progressbar"
          aria-valuemin={0}
          aria-valuemax={trip.stop_count}
          aria-valuenow={trip.done_count}
          accessibilityValue={{
            min: 0,
            max: trip.stop_count,
            now: trip.done_count,
          }}
          style={{ height: 4, borderRadius: 3, backgroundColor: c.quiet }}
        >
          <View
            style={{
              height: 4,
              borderRadius: 3,
              width: `${progress * 100}%`,
              backgroundColor: c.brandStrong,
            }}
          />
        </View>
      ) : null}
      <View
        style={{
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.line,
          paddingTop: 8,
          flexDirection: "row",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <RiderText
          style={[s.note, { color: c.secondary, flexGrow: 1, flexShrink: 1 }]}
        >
          {[
            started || done
              ? trip.done_count + " of " + trip.stop_count + " stops complete"
              : null,
            distanceKm != null ? distance(distanceKm) : null,
            showPay && trip.pay_total != null
              ? riderMoney(trip.pay_total)
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </RiderText>
        <RiderText
          style={{ fontSize: 13, fontWeight: "700", color: c.brandStrong }}
        >
          {action} →
        </RiderText>
      </View>
    </Pressable>
  );
}

export function RiderTripList({
  now,
  trips: original,
  scope,
  onSelect,
  showPay,
}: {
  now?: number;
  trips: OdooTrip[];
  scope: string;
  onSelect: (id: number) => void;
  showPay: boolean;
}) {
  const c = useRiderColors();
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(6);
  const trips = useMemo(
    () =>
      original
        .filter((t) => matchesTrip(t, filter))
        .sort(
          scope === "past"
            ? (a, b) => b.date.localeCompare(a.date) || b.id - a.id
            : dispatchOrder,
        ),
    [original, filter, scope],
  );
  if (!original.length) return <RiderEmpty scope={scope} />;
  return (
    <View style={{ gap: 12 }}>
      {original.length > 3 || filter ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderRadius: 14,
            backgroundColor: c.panel,
            borderWidth: 1,
            borderColor: c.line,
            paddingHorizontal: 12,
          }}
        >
          <Ionicons name="search-outline" size={18} color={c.secondary} />
          <TextInput
            accessibilityLabel="Find a trip by reference or pickup"
            value={filter}
            onChangeText={(v) => {
              setFilter(v);
              setLimit(6);
            }}
            placeholder="Trip number or pickup"
            placeholderTextColor={c.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ minHeight: 44, flex: 1, color: c.title, fontSize: 15 }}
          />
          {filter ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear trip search"
              onPress={() => setFilter("")}
              style={{ padding: 10 }}
            >
              <Ionicons name="close-circle" size={20} color={c.secondary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!trips.length ? (
        <RiderText>
          No matching trips. Check the number or pickup location.
        </RiderText>
      ) : null}
      {trips.slice(0, limit).map((trip, i) => {
        const group = (t: OdooTrip) =>
          scope === "past"
            ? "Completed trips"
            : scope === "upcoming"
              ? tripDate(t.date)
              : t.state === "started"
                ? "In progress"
                : "Pickup queue";
        return (
          <View key={trip.id} style={{ gap: 8 }}>
            {!i || group(trips[i - 1]) !== group(trip) ? (
              <RiderText style={[s.sectionLabel, { color: c.title }]}>
                {group(trip)}
              </RiderText>
            ) : null}
            <RiderTripCard
              trip={trip}
              now={now}
              onPress={() => onSelect(trip.id)}
              featured={scope === "live" && i === 0 && trip.state === "started"}
              showPay={showPay}
            />
          </View>
        );
      })}
      {trips.length > limit ? (
        <RiderButton
          variant="outline"
          label={"Show more trips (" + (trips.length - limit) + ")"}
          onPress={() => setLimit((l) => l + 6)}
        />
      ) : null}
    </View>
  );
}

export function RiderEmpty({ scope }: { scope: string }) {
  const c = useRiderColors();
  return (
    <View style={[s.empty, { borderColor: c.line, backgroundColor: c.panel }]}>
      <View style={[s.emptyIcon, { backgroundColor: c.quiet }]}>
        <Ionicons
          name={
            scope === "past" ? "checkmark-done-outline" : "navigate-outline"
          }
          size={30}
          color={c.secondary}
        />
      </View>
      <RiderText style={s.emptyTitle}>
        {scope === "past"
          ? "No completed trips yet"
          : scope === "upcoming"
            ? "Nothing scheduled yet"
            : "No active trips"}
      </RiderText>
      <RiderText style={[s.emptyCopy, { color: c.secondary }]}>
        {scope === "past"
          ? "Your completed trips and their details will appear here."
          : "Trips appear here when dispatch sends them to your account. Refresh once a trip has been sent."}
      </RiderText>
    </View>
  );
}

export function RiderTripOverview({
  trip,
  showPay,
}: {
  trip: OdooTrip;
  showPay: boolean;
}) {
  const c = useRiderColors();
  const quoted = dispatchDistance(trip);
  return (
    <View
      style={[s.overview, { backgroundColor: c.panel, borderColor: c.line }]}
    >
      <View style={s.between}>
        <RiderText style={[s.tripReference, { color: c.secondary }]}>
          {trip.name}
        </RiderText>
        <RiderStatus state={trip.state} accepted={trip.accepted} />
      </View>
      <RiderText style={s.routeTitle}>{trip.origin || "Your route"}</RiderText>
      <RiderText style={[s.note, { color: c.secondary }]}>
        {[tripDate(trip.date), trip.slot].filter(Boolean).join(" · ")}
      </RiderText>
      <View style={[s.overviewStats, { borderTopColor: c.line }]}>
        {[
          { label: "STOPS", value: `${trip.done_count} / ${trip.stop_count}` },
          {
            label: "DISPATCH KM",
            value: quoted !== null ? distance(quoted) : "Unavailable",
          },
          ...(showPay && trip.pay_total != null
            ? [{ label: "TRIP PAY", value: riderMoney(trip.pay_total) }]
            : []),
        ].map((item) => (
          <View key={item.label} style={{ flex: 1, gap: 5 }}>
            <RiderText style={[s.small, { color: c.secondary }]}>
              {item.label}
            </RiderText>
            <RiderText style={s.statValue}>{item.value}</RiderText>
          </View>
        ))}
      </View>
      <RiderText style={[s.note, { color: c.secondary }]}>
        {quoted !== null
          ? `Quoted distance: ${distance(quoted)}`
          : "Dispatch distance was not returned by Odoo. Refresh to check again."}
      </RiderText>
      <RiderText style={[s.note, { color: c.secondary }]}>
        Travelled: {distance(trip.km_travelled)}
      </RiderText>
      {showPay && trip.pay_total != null ? (
        <RiderText style={[s.note, { color: c.secondary }]}>
          Trip pay calculated by Odoo
        </RiderText>
      ) : null}
    </View>
  );
}

export function RiderStopCard({
  current = false,
  showPay,
  stop,
  index,
  children,
}: {
  showPay: boolean;
  current?: boolean;
  stop: OdooStop;
  index: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(current);
  useEffect(() => {
    setOpen(current);
  }, [current]);
  const c = useRiderColors();
  return (
    <View
      style={[s.section, { borderColor: c.line, backgroundColor: c.panel }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${current ? "Next stop, " : ""}Stop ${index + 1}: ${stop.name}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={s.stopTrigger}
      >
        <View
          style={[
            s.stopNumber,
            {
              backgroundColor: stop.state === "done" ? c.successLight : c.quiet,
            },
          ]}
        >
          {stop.state === "done" ? (
            <Ionicons name="checkmark" size={18} color={c.success} />
          ) : (
            <RiderText style={s.sectionLabel}>{index + 1}</RiderText>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <RiderText style={s.sectionLabel}>
            {stop.destination || stop.name}
          </RiderText>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {current ? "Next stop · " : ""}
            {stop.kind_label} · {stop.name}
          </RiderText>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {`${distance(stop.quoted_km)} quoted`}
            {showPay && stop.pay_amount != null
              ? " · " + riderMoney(stop.pay_amount)
              : ""}
          </RiderText>
          {stop.actual_km > 0 ? (
            <RiderText style={[s.note, { color: c.secondary }]}>
              {distance(stop.actual_km)} actual
            </RiderText>
          ) : null}
          <View style={{ alignSelf: "flex-start" }}>
            <RiderStatus state={stop.state} />
          </View>
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={17}
          color={c.secondary}
        />
      </Pressable>
      {open ? (
        <View style={[s.sectionBody, { borderTopColor: c.line }]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

export function RiderEarningsSummary({
  total,
  paid,
  pending,
  underReview,
}: {
  total: number;
  paid: number;
  pending: number;
  underReview: number;
}) {
  const c = useRiderColors();
  return (
    <View
      style={[s.earnings, { backgroundColor: c.panel, borderColor: c.line }]}
    >
      <RiderText style={[s.caption, { color: c.secondary }]}>
        Total earnings
      </RiderText>
      <RiderText style={s.earningsValue}>{riderMoney(total)}</RiderText>
      <View style={[s.overviewStats, { borderTopColor: c.line }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <RiderText style={[s.note, { color: c.secondary }]}>
            Paid out
          </RiderText>
          <RiderText style={[s.pay, { color: c.success }]}>
            {riderMoney(paid)}
          </RiderText>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <RiderText style={[s.note, { color: c.secondary }]}>
            Pending
          </RiderText>
          <RiderText style={s.pay}>{riderMoney(pending)}</RiderText>
        </View>
      </View>
      {underReview > 0 ? (
        <RiderText style={[s.note, { color: c.secondary }]}>
          {underReview} {underReview === 1 ? "stop" : "stops"} awaiting distance
          review
        </RiderText>
      ) : null}
    </View>
  );
}

export function RiderEarningRow({
  date,
  trip,
  area,
  pay,
  paid,
  reviewState,
}: {
  date: string;
  trip: string;
  area: string;
  pay: number;
  paid: boolean;
  reviewState: string;
}) {
  const c = useRiderColors();
  return (
    <View style={[s.earningRow, { borderBottomColor: c.line }]}>
      <View style={[s.earningIcon, { backgroundColor: c.quiet }]}>
        <Ionicons name="location-outline" size={20} color={c.secondary} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <RiderText style={s.sectionLabel}>{area || "Delivery"}</RiderText>
        <RiderText style={[s.note, { color: c.secondary }]}>
          {tripDate(date)} · {trip}
        </RiderText>
        {reviewState === "to_review" ? (
          <RiderText style={[s.note, { color: c.warning }]}>
            Distance under review
          </RiderText>
        ) : null}
      </View>
      <View style={{ alignItems: "flex-end", gap: 5 }}>
        <RiderText style={s.sectionLabel}>{riderMoney(pay)}</RiderText>
        <RiderText style={[s.note, { color: paid ? c.success : c.secondary }]}>
          {paid ? "Paid" : "Pending"}
        </RiderText>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  shell: { flex: 1 },
  topbar: { borderBottomWidth: 1, paddingHorizontal: 20 },
  topbarInner: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    minHeight: 77,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandDivider: { width: 1, height: 23 },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
    flexGrow: 1,
  },
  pay: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  body: { fontSize: 14, lineHeight: 21, includeFontPadding: false },
  small: {
    fontSize: 9,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 1.05,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 5 },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { fontSize: 11, fontWeight: "700" },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 24, lineHeight: 30, letterSpacing: -1, fontWeight: "700" },
  caption: { fontSize: 12, lineHeight: 18 },
  tripCard: { padding: 14, borderWidth: 1, borderRadius: 18, gap: 13 },
  tripReference: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
    flexShrink: 1,
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    flexShrink: 0,
  },
  statusText: { fontSize: 10, lineHeight: 14, fontWeight: "600" },
  dot: { width: 5, height: 5, borderRadius: 3 },
  routeTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  note: { fontSize: 12, lineHeight: 18 },
  button: {
    borderWidth: 1,
    borderRadius: 13,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  buttonLabel: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    flexShrink: 1,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderRadius: 10,
    padding: 13,
    gap: 9,
  },
  section: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  sectionTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 17,
    minHeight: 56,
  },
  sectionLabel: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  sectionBody: { borderTopWidth: 1, padding: 16, gap: 14 },
  empty: {
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 30,
    borderRadius: 21,
    borderWidth: 1,
    borderBottomWidth: 2,
    shadowColor: "#111827",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 9,
    elevation: 2,
    gap: 12,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "600",
    textAlign: "center",
  },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 280,
  },
  overview: { borderWidth: 1, borderRadius: 16, padding: 18, gap: 12 },
  overviewStats: {
    borderTopWidth: 1,
    marginTop: 6,
    paddingTop: 17,
    flexDirection: "row",
    gap: 12,
  },
  statValue: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  stopTrigger: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
  },
  stopNumber: {
    height: 30,
    width: 30,
    borderRadius: 9,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 1,
  },
  earnings: { borderWidth: 1, borderRadius: 16, padding: 23, gap: 14 },
  earningsValue: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "700",
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  earningRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 18,
    borderBottomWidth: 1,
  },
  earningIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
});
