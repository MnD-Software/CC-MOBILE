import { requireOptionalNativeModule } from "expo";
import { Keyboard, Platform } from "react-native";

// Expo Go and older binaries use normal field-based autofill.
const autofill =
  Platform.OS === "android"
    ? requireOptionalNativeModule<{ commit(): Promise<void> }>(
        "CakeCityAutofill",
      )
    : null;

export async function finishPasswordEntry(
  _username: string,
  _password: string,
) {
  Keyboard.dismiss();
  try {
    await autofill?.commit();
  } catch {
    // A missing or unavailable password manager must never block sign-in.
  }
}
