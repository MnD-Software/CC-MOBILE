import { router } from "expo-router";
import { Text } from "@/components/ui/Typography";
import { Screen, Notice, ui as baseUi } from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { useThemedStyles } from "@/theme/ThemeProvider";
export default function Legal() {
  const ui = useThemedStyles(baseUi);
  return (
    <Screen title="The important details." back>
      <Text style={ui.body}>
        Read Cake City's privacy policy and terms in the app.
      </Text>
      <Button
        variant="outline"
        label="Privacy policy"
        onPress={() =>
          router.push({
            pathname: "/information/[slug]",
            params: { slug: "privacy-policy" },
          })
        }
      />
      <Button
        variant="outline"
        label="Terms & conditions"
        onPress={() =>
          router.push({
            pathname: "/information/[slug]",
            params: { slug: "terms-and-conditions" },
          })
        }
      />
      <Notice message="To request a copy or deletion of your account information, contact Cake City customer support with the email on your account." />
      <Button
        variant="outline"
        label="Contact Cake City about my data"
        onPress={() => router.push("/requests")}
      />
    </Screen>
  );
}
