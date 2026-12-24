import { useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { shopApi, CATALOGUE_STALE_TIME_MS } from "../commerce/api";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/auth/AuthProvider";
import { sprites } from "../account/PixelSimba";
import { welcomePortraits } from "../account/PinkSimba";
import { photos } from "./SignatureBackdrop";
import { clearAuthArt, preloadAuthArt, watchArtMemory } from "./authArtwork";

export function PreloadWelcome() {
  const { customer, restoring } = useAuth();
  const signedIn = Boolean(customer);
  const cache = useQueryClient();
  // Use the real public Home request to wake a cold service while the form
  // is open. Home shares the same in-flight request. Never poll or send credentials.
  useEffect(() => {
    if (restoring || signedIn) return;
    const prepareHome = () => {
      void cache.prefetchQuery({
        queryKey: ["catalogue", "home", "deals-and-steals", 206],
        queryFn: ({ signal }) => shopApi.productsByCategory(206, signal),
        staleTime: CATALOGUE_STALE_TIME_MS,
        retry: false,
      });
    };
    prepareHome();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") prepareHome();
    });
    return () => subscription.remove();
  }, [cache, restoring, signedIn]);
  useEffect(() => {
    if (signedIn) {
      clearAuthArt();
      return;
    }
    const stop = watchArtMemory();
    // Decode local artwork behind the splash, in parallel with session restore.
    // Returning members cancel outstanding work via clearAuthArt above.
    warmWelcome();
    return stop;
  }, [signedIn]);
  return null;
}

let font: Promise<void> | undefined;
export function warmWelcome() {
  font ??= Ionicons.loadFont()
    .then(() => {})
    .catch(() => {
      font = undefined;
    });
  void preloadAuthArt([
    require("../../../assets/cake-city-logo.png"),
    sprites,
    ...welcomePortraits,
    ...photos.login,
    ...photos.register,
  ]);
}
