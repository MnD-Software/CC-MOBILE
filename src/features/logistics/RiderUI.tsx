import { CakeCityLoader } from "@/components/ui/CakeCityLoader";
import { LoadingBar } from "@/components/ui/LoadingBar";
import { TypingScrollView } from "@/components/ui/TypingScrollView";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ReactNode } from "react";
import {
  Platform,
  Pressable,
  KeyboardAvoidingView,
  StyleSheet,
  Text as NativeText,
  TextInput,
  View,
  type TextProps,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { BrandLogo } from "@/components/BrandLogo";
import type { OdooTrip, OdooStop } from "./odoo-rider-api";

type Icon = keyof typeof Ionicons.glyphMap;
export const riderMoney = (value: number) =>
  `KES ${value.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

export function useRiderColors() {
  const { colors, isDark } = useTheme();
  return {
    ...colors,
    canvas: isDark ? colors.background : "#F5F4F1",
    panel: isDark ? colors.surface : "#FFFFFF",
    line: isDark ? colors.border : "#E4E1DE",
    quiet: isDark ? colors.surfaceRaised : "#F1F0ED",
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
  children,
  name,
  portrait,
  onProfile,
  onSignOut,
  signingOut,
}: {
  children: ReactNode;
  name?: string;
  portrait?: ReactNode;
  onProfile?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
}) {
  const c = useRiderColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[s.shell, { backgroundColor: c.canvas, paddingTop: insets.top }]}
    >
      <View
        style={[
          s.topbar,
          { backgroundColor: c.panel, borderBottomColor: c.line },
        ]}
      >
        <View style={s.topbarInner}>
          <View style={s.brandRow}>
            <BrandLogo width={87} />
            <View style={[s.brandDivider, { backgroundColor: c.line }]} />
            <RiderText style={[s.small, { color: c.secondary }]}>
              DELIVERIES
            </RiderText>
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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <TypingScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            s.content,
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
  const c = useRiderColors();
  return (
    <View style={{ gap: 7 }}>
      <RiderText style={[s.fieldLabel, { color: c.secondary }]}>
        {label}
      </RiderText>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={c.secondary}
        style={[
          s.input,
          { color: c.title, backgroundColor: c.panel, borderColor: c.line },
          props.style,
        ]}
      />
    </View>
  );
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
    <View
      accessibilityRole={error ? "alert" : undefined}
      style={[
        s.notice,
        {
          borderColor: error ? c.error : c.line,
          backgroundColor: error ? c.errorLight : c.quiet,
        },
      ]}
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
    </View>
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
  icon = "options-outline",
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  icon?: Icon;
}) {
  const [open, setOpen] = useState(defaultOpen);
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
        onPress={() => setOpen(!open)}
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
      {open ? (
        <View style={[s.sectionBody, { borderTopColor: c.line }]}>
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
  const c = useRiderColors();
  return (
    <View
      accessibilityRole="tablist"
      style={[s.navigation, { borderBottomColor: c.line }]}
    >
      {(
        [
          { id: "trips", label: "My trips", icon: "navigate-outline" },
          { id: "earnings", label: "Earnings", icon: "wallet-outline" },
        ] as const
      ).map((item) => {
        const selected = page === item.id;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(item.id)}
            style={[
              s.navItem,
              { borderBottomColor: selected ? c.action : "transparent" },
            ]}
          >
            <Ionicons
              name={item.icon}
              size={19}
              color={selected ? c.title : c.secondary}
            />
            <RiderText
              style={[s.navText, { color: selected ? c.title : c.secondary }]}
            >
              {item.label}
            </RiderText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function RiderFilters({
  scope,
  onChange,
}: {
  scope: string;
  onChange: (scope: string) => void;
}) {
  const c = useRiderColors();
  return (
    <View
      accessibilityRole="tablist"
      style={[s.filters, { backgroundColor: c.quiet }]}
    >
      {[
        { id: "live", label: "Active" },
        { id: "upcoming", label: "Upcoming" },
        { id: "past", label: "Completed" },
      ].map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="tab"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: scope === item.id }}
          aria-selected={scope === item.id}
          onPress={() => onChange(item.id)}
          style={[
            s.filter,
            {
              backgroundColor: scope === item.id ? c.panel : "transparent",
              borderColor: scope === item.id ? c.line : "transparent",
            },
          ]}
        >
          <RiderText
            style={[
              s.filterText,
              { color: scope === item.id ? c.title : c.secondary },
            ]}
          >
            {item.label}
          </RiderText>
        </Pressable>
      ))}
    </View>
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

export function RiderTripCard({
  trip,
  onPress,
  featured = false,
}: {
  trip: OdooTrip;
  onPress: () => void;
  featured?: boolean;
}) {
  const c = useRiderColors();
  const progress =
    trip.stop_count > 0
      ? Math.min(1, Math.max(0, trip.done_count / trip.stop_count))
      : 0;
  return (
    <View
      style={[
        s.tripCard,
        { backgroundColor: c.panel, borderColor: c.line },
        featured && { borderTopColor: c.action, borderTopWidth: 3 },
      ]}
    >
      <View style={s.between}>
        <RiderText style={[s.tripReference, { color: c.secondary }]}>
          {trip.name}
        </RiderText>
        <RiderStatus state={trip.state} accepted={trip.accepted} />
      </View>
      <View style={s.routeRow}>
        <View style={s.routeTrack}>
          <View style={[s.originDot, { borderColor: c.secondary }]} />
          <View style={[s.routeLine, { backgroundColor: c.line }]} />
          <Ionicons name="location" size={16} color={c.action} />
        </View>
        <View style={{ flex: 1, gap: 17 }}>
          <View style={{ gap: 3 }}>
            <RiderText style={[s.small, { color: c.secondary }]}>
              PICKUP
            </RiderText>
            <RiderText style={s.routeTitle}>
              {trip.origin || "Pickup location in trip"}
            </RiderText>
          </View>
          <View style={{ gap: 3 }}>
            <RiderText style={s.routeTitle}>
              {trip.stop_count} {trip.stop_count === 1 ? "stop" : "stops"} on
              this route
            </RiderText>
            <RiderText style={[s.note, { color: c.secondary }]}>
              {[tripDate(trip.date), trip.slot].filter(Boolean).join(" · ")}
            </RiderText>
          </View>
        </View>
      </View>
      {trip.stops?.length ? (
        <View
          style={{
            gap: 12,
            borderTopWidth: 1,
            borderTopColor: c.line,
            paddingTop: 16,
          }}
        >
          <RiderText style={[s.small, { color: c.secondary }]}>
            DELIVERY STOPS
          </RiderText>
          {trip.stops.map((stop, index) => (
            <View
              key={stop.id}
              style={{
                flexDirection: "row",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <View
                style={[
                  s.stopNumber,
                  {
                    backgroundColor:
                      stop.state === "done" ? c.successLight : c.quiet,
                  },
                ]}
              >
                {stop.state === "done" ? (
                  <Ionicons name="checkmark" size={17} color={c.success} />
                ) : (
                  <RiderText style={s.sectionLabel}>{index + 1}</RiderText>
                )}
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <RiderText style={s.sectionLabel}>
                  {stop.destination || stop.name}
                </RiderText>
                <RiderText style={[s.note, { color: c.secondary }]}>
                  {stop.kind_label} · {distance(stop.quoted_km)} ·{" "}
                  {riderMoney(stop.pay_amount)}
                </RiderText>
                <View style={{ alignSelf: "flex-start" }}>
                  <RiderStatus state={stop.state} />
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[s.tripFooter, { borderTopColor: c.line }]}>
        <View style={{ gap: 5, flex: 1 }}>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {trip.done_count} of {trip.stop_count} stops complete
          </RiderText>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {dispatchDistance(trip) !== null
              ? `${distance(dispatchDistance(trip)!)} dispatch distance`
              : "Dispatch distance not returned by Odoo"}
          </RiderText>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {distance(trip.km_travelled)} travelled
          </RiderText>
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
            style={[s.progress, { backgroundColor: c.quiet }]}
          >
            <View
              style={{
                height: "100%",
                width: `${progress * 100}%`,
                backgroundColor: c.action,
                borderRadius: 3,
              }}
            />
          </View>
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <RiderText style={[s.small, { color: c.secondary }]}>
            TRIP PAY
          </RiderText>
          <RiderText style={s.pay}>{riderMoney(trip.pay_total)}</RiderText>
        </View>
      </View>
      <RiderButton
        label={trip.state === "done" ? "View summary" : "View trip"}
        variant={featured ? "primary" : "outline"}
        onPress={onPress}
      />
    </View>
  );
}

export function RiderTripList({
  trips,
  scope,
  onSelect,
}: {
  trips: OdooTrip[];
  scope: string;
  onSelect: (id: number) => void;
}) {
  const c = useRiderColors();
  const featured =
    scope === "live"
      ? (trips.find((trip) => trip.state === "started") ?? trips[0])
      : undefined;
  if (!trips.length) return <RiderEmpty scope={scope} />;
  return (
    <View style={{ gap: 14 }}>
      <View style={s.between}>
        <RiderText style={s.sectionLabel}>
          {scope === "past"
            ? "Trip history"
            : scope === "upcoming"
              ? "Scheduled trips"
              : "Your route list"}
        </RiderText>
        <RiderText style={[s.note, { color: c.secondary }]}>
          {trips.length} {trips.length === 1 ? "trip" : "trips"}
        </RiderText>
      </View>
      {featured ? (
        <RiderTripCard
          trip={featured}
          onPress={() => onSelect(featured.id)}
          featured
        />
      ) : null}
      {trips
        .filter((trip) => trip.id !== featured?.id)
        .map((trip) => (
          <RiderTripCard
            key={trip.id}
            trip={trip}
            onPress={() => onSelect(trip.id)}
          />
        ))}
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

export function RiderTripOverview({ trip }: { trip: OdooTrip }) {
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
          { label: "TRIP PAY", value: riderMoney(trip.pay_total) },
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
      <RiderText style={[s.note, { color: c.secondary }]}>
        Trip pay calculated by Odoo
      </RiderText>
    </View>
  );
}

export function RiderStopCard({
  stop,
  index,
  children,
}: {
  stop: OdooStop;
  index: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const c = useRiderColors();
  return (
    <View
      style={[s.section, { borderColor: c.line, backgroundColor: c.panel }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Stop ${index + 1}: ${stop.name}`}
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
            {stop.kind_label} · {stop.name}
          </RiderText>
          <RiderText style={[s.note, { color: c.secondary }]}>
            {`${distance(stop.quoted_km)} quoted`} ·{" "}
            {riderMoney(stop.pay_amount)}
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
    padding: 20,
    gap: 22,
    flexGrow: 1,
  },
  body: { fontSize: 14, lineHeight: 21 },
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
  title: { fontSize: 30, lineHeight: 36, letterSpacing: -1, fontWeight: "700" },
  caption: { fontSize: 12, lineHeight: 18 },
  navigation: { flexDirection: "row", borderBottomWidth: 1, gap: 26 },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 51,
    paddingHorizontal: 2,
    borderBottomWidth: 2,
  },
  navText: { fontSize: 14, fontWeight: "600" },
  filters: { flexDirection: "row", padding: 4, borderRadius: 10 },
  filter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
    paddingHorizontal: 5,
    paddingVertical: 8,
    borderRadius: 7,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: "600" },
  tripCard: { padding: 18, borderWidth: 1, borderRadius: 16, gap: 19 },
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
  routeRow: { flexDirection: "row", gap: 13 },
  routeTrack: {
    alignItems: "center",
    width: 17,
    paddingTop: 7,
    paddingBottom: 26,
  },
  originDot: { width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
  routeLine: { flex: 1, width: 1, minHeight: 25, marginVertical: 5 },
  routeTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  tripFooter: {
    borderTopWidth: 1,
    paddingTop: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  note: { fontSize: 12, lineHeight: 18 },
  pay: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  progress: {
    height: 4,
    borderRadius: 3,
    overflow: "hidden",
    width: "100%",
    maxWidth: 145,
    marginTop: 3,
  },
  button: {
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  buttonLabel: {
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
  fieldLabel: { fontSize: 12, lineHeight: 17, fontWeight: "500" },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
  },
  empty: {
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 42,
    borderRadius: 16,
    borderWidth: 1,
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
