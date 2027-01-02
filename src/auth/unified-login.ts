type LoginServices = {
  customer: (login: string, password: string) => Promise<void>;
  rider: (login: string, password: string) => Promise<unknown>;
  ridersEnabled: boolean;
  exactRiderLogin?: boolean;
};

/** Direct CCOS sign-in preserves the assigned ID. Ordinary email sign-in stays customer-first. */
export async function unifiedLogin(
  login: string,
  password: string,
  services: LoginServices,
) {
  const value = login.replace(/[\u200B-\u200F\u2060\uFEFF]/g, "").trim();
  const phone = /^(?:\+?254|0)[17]\d{8}$/.test(value.replace(/[\s()\-]/g, ""));
  if (!password) throw new Error("Enter your password.");
  if ((phone || services.exactRiderLogin) && !services.ridersEnabled)
    throw new Error(
      "Phone sign-in is unavailable in this preview. Reopen the latest preview and try again.",
    );
  if (services.exactRiderLogin) {
    if (!value) throw new Error("Enter your CCOS login.");
    await services.rider(value, password);
    return "rider" as const;
  }
  if (phone && services.ridersEnabled) {
    const digits = value.replace(/[\s+()\-]/g, "");
    await services.rider(
      digits.startsWith("0") ? "254" + digits.slice(1) : digits,
      password,
    );
    return "rider" as const;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    throw new Error("Enter a valid email address or phone number.");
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
