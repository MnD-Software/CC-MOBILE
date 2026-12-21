import { useEffect } from "react";
import { useAuth } from "@/auth/AuthProvider";
import { sprites } from "../account/PixelSimba";
import { welcomePortraits } from "../account/PinkSimba";
import { photos } from "./SignatureBackdrop";
import { clearAuthArt, preloadAuthArt, watchArtMemory } from "./authArtwork";

export function PreloadWelcome() {
  const { customer } = useAuth();
  const signedIn = Boolean(customer);
  useEffect(() => {
    if (signedIn) {
      clearAuthArt();
      return;
    }
    const stop = watchArtMemory();
    void preloadAuthArt([
      sprites,
      ...welcomePortraits,
      ...photos.login,
      ...photos.register,
    ]);
    return stop;
  }, [signedIn]);
  return null;
}
