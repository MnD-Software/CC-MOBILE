import { useQueryClient } from "@tanstack/react-query";
import { shopApi, CATALOGUE_STALE_TIME_MS } from "../commerce/api";
import { useEffect } from "react";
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
    void cache.prefetchQuery({
      queryKey: ["catalogue", "home", "deals-and-steals", 206],
      queryFn: ({ signal }) => shopApi.productsByCategory(206, signal),
      staleTime: CATALOGUE_STALE_TIME_MS,
      retry: false,
    });
  }, [cache, restoring, signedIn]);
  useEffect(() => {
    if (signedIn) {
      clearAuthArt();
      return;
    }
    const stop = watchArtMemory();
    // Avoid decoding both photo sets for a returning customer. A fresh
    // install resolves local storage first and warms the images during launch.
    const warm = () =>
      void preloadAuthArt([
        sprites,
        ...welcomePortraits,
        ...photos.login,
        ...photos.register,
      ]);
    if (!restoring) warm();
    return stop;
  }, [signedIn, restoring]);
  return null;
}
