import { ClubChallenges } from "./ClubChallenges";
import { GiftCards } from "./GiftCards";
import { LoyaltyExtras } from "./LoyaltyExtras";
import { ClubPageTheme } from "./ClubAppearance";
import { HeaderActions } from "@/components/storefront/HeaderActions";
import { ClubMembership } from "./ClubMembership";
import { PromotionsShelf } from "@/features/commerce/PromotionsShelf";
import { ClubWelcome } from "./ClubWelcome";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { clubLayout } from "./member-card";
import {
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { Screen, CommerceBrowseHeader } from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { useCouponWallet } from "@/features/commerce/coupon-wallet";
import { useTheme } from "@/theme/ThemeProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { useScreenActive } from "@/design/useScreenActive";

export function RewardsScreen() {
  return (
    <ClubPageTheme>
      <RewardsContent />
    </ClubPageTheme>
  );
}
function RewardsContent() {
  const { width, height } = useWindowDimensions();
  const { compact } = clubLayout(width, height);
  const { milestone } = useLocalSearchParams<{ milestone?: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const focused = useScreenActive();
  const viewedMilestone = useRef<string | undefined>(undefined);
  const [memberY, setMemberY] = useState(0);
  useEffect(() => {
    if (
      !focused ||
      !milestone ||
      !memberY ||
      viewedMilestone.current === milestone
    )
      return;
    const frame = requestAnimationFrame(() => {
      if (!scrollRef.current) return;
      scrollRef.current.scrollTo({
        y: Math.max(0, memberY - 12),
        animated: false,
      });
      viewedMilestone.current = milestone;
    });
    return () => cancelAnimationFrame(frame);
  }, [focused, milestone, memberY]);
  const { customer } = useAuth();
  const wallet = useCouponWallet(customer?.id);
  const { colors } = useTheme();
  const quickActions = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <GiftCards key={wallet.scope} />
      {customer?.role === "customer" || customer?.role === "admin" ? (
        <ClubChallenges key={"challenges:" + customer.id} owner={customer.id} />
      ) : null}
    </View>
  );
  return (
    <Screen
      backgroundColor={colors.background}
      contentStyle={{
        gap: compact ? 6 : 8,
        paddingTop: compact ? 2 : 5,
        maxWidth: 500,
        paddingHorizontal: compact ? 12 : 16,
      }}
      scrollRef={scrollRef}
      header={
        <CommerceBrowseHeader
          brand={<BrandLogo header />}
          right={<HeaderActions />}
          children={null}
        />
      }
    >
      {!customer && <ClubWelcome />}
      <View onLayout={(event) => setMemberY(event.nativeEvent.layout.y)}>
        <ClubMembership
          compact={compact}
          key={wallet.scope}
          walletScope={wallet.scope}
          quickActions={quickActions}
          couponWallet={<PromotionsShelf />}
          revealToken={milestone}
        />
      </View>
      {!customer ? quickActions : null}
      <LoyaltyExtras />
      {customer && customer.role !== "customer" ? (
        <Button
          label="Return to team workspace"
          variant="outline"
          onPress={() => router.push("/workspace")}
        />
      ) : null}
      {!customer ? <PromotionsShelf /> : null}
      {!customer ? (
        <Button
          label="Sign in to Club"
          onPress={() => router.push("/sign-in")}
        />
      ) : null}
    </Screen>
  );
}
