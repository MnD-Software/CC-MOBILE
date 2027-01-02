type LoginServices = {
  customer: (login: string, password: string) => Promise<void>;
  rider: (login: string, password: string) => Promise<unknown>;
  ridersEnabled: boolean;
};

/** CCOS accepts rider IDs and Kenyan mobile numbers. Email stays customer-first. */
export async function unifiedLogin(
  login: string,
  password: string,
  services: LoginServices,
) {
  const value = login.replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim();
  if (!password) throw new Error("Enter your password.");
  if (!value.includes("@")) {
    const compact = value.replace(/[\s()-]/g, "");
    const phone = /^(?:\+?254|0)[17]\d{8}$/.test(compact);
    if (!phone && !/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,127}$/.test(value))
      throw new Error("Enter a valid email address, phone number or username.");
    if (!services.ridersEnabled)
      throw new Error(
        "Rider sign-in is unavailable in this preview. Reopen the latest preview and try again.",
      );
    // Keep usernames case-sensitive. Never replay a rejected password under a second ID.
    const identifier = phone
      ? compact.replace(/^0/, "254").replace(/^\+/, "")
      : value;
    await services.rider(identifier, password);
    return "rider" as const;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    throw new Error("Enter a valid email address, phone number or username.");
  try {
    await services.customer(value.toLowerCase(), password);
    return "customer" as const;
  } catch (error) {
    // Network, throttling and server failures must not replay credentials elsewhere.
    if (
      !services.ridersEnabled ||
      (error as { status?: number }).status !== 401
    )
      throw error;
    try {
      await services.rider(value, password);
    } catch (riderError) {
      if ([401, 403].includes((riderError as { status?: number }).status ?? 0))
        throw new Error(
          "We couldn't sign you in. Check your login and password.",
        );
      throw riderError;
    }
    return "rider" as const;
  }
}
