import { router } from "expo-router";
import { Linking } from "react-native";
import { Text } from "@/components/ui/Typography";
import {
  Screen,
  Notice,
  ui as baseUi,
  useToast,
} from "@/components/ui/Commerce";
import { Button } from "@/components/ui/Button";
import { useThemedStyles } from "@/theme/ThemeProvider";
export default function Legal() {
  const ui = useThemedStyles(baseUi);
  const toast = useToast();
  return (
    <Screen title="The important details." back>
      <Text style={ui.body}>
        Read Cake City's privacy policy on our website and other published
        policy copies here in the app.
      </Text>
      <Button
        variant="outline"
        label="Privacy policy"
        onPress={() =>
          void Linking.openURL("https://cakecity.co.ke/privacy-policy/").catch(
            () =>
              toast(
                "The privacy policy could not be opened. Please try again.",
              ),
          )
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
