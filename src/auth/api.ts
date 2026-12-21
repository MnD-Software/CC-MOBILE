import { z } from "zod";
import { api } from "@/api/client";
const customerSchema = z.object({
  id: z.string(),
  email: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  role: z.string(),
});
const sessionSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(32),
  token_type: z.literal("bearer"),
  expires_in: z.number().positive(),
  customer: customerSchema,
});
export type Customer = z.infer<typeof customerSchema>;
export type MobileSession = z.infer<typeof sessionSchema>;
export type ProfileInput = Pick<
  Customer,
  "first_name" | "last_name" | "phone"
> & {
  email_change?: { email: string; code: string };
};
const AUTH_TIMEOUT_MS = 45_000;

async function session(path: string, body: unknown) {
  return sessionSchema.parse(
    await api.post<unknown>(path, body, { timeoutMs: AUTH_TIMEOUT_MS }),
  );
}
export const authApi = {
  requestEmailCode: (email: string, password: string) =>
    api.post<void>(
      "/v1/account/email-code",
      { email, password },
      { auth: true, timeoutMs: AUTH_TIMEOUT_MS },
    ),
  updateProfile: async (input: ProfileInput) =>
    customerSchema.parse(
      await api.put<unknown>("/v1/account/profile", input, { auth: true }),
    ),
  login: (email: string, password: string) =>
    session("/v1/auth/mobile/login", { email, password }),
  requestAccessCode: async (
    destination: string,
    purpose: "register" | "login",
  ) => {
    const result = await api.post<unknown>(
      "/v1/auth/mobile/code",
      { destination, purpose },
      { timeoutMs: AUTH_TIMEOUT_MS },
    );
    const response = z
      .object({
        channel: z.literal("email"),
        resend_after: z.number().int().nonnegative(),
      })
      .safeParse(result);
    if (!response.success)
      throw new Error(
        "We couldn’t confirm the email code request. Please try again.",
      );
    return response.data;
  },
  loginWithCode: (email: string, code: string) =>
    session("/v1/auth/mobile/code-login", { email, code }),
  register: (input: {
    email: string;
    code: string;
    password: string;
    first_name: string;
    last_name: string;
    phone?: string;
  }) => session("/v1/auth/mobile/register", input),
  google: (idToken: string) =>
    session("/v1/auth/mobile/google", { id_token: idToken }),
  refresh: (refreshToken: string) =>
    session("/v1/auth/mobile/refresh", { refresh_token: refreshToken }),
  logout: (refreshToken: string) =>
    api.post<void>(
      "/v1/auth/mobile/logout",
      { refresh_token: refreshToken },
      { timeoutMs: AUTH_TIMEOUT_MS },
    ),
  forgotPassword: (email: string) =>
    api.post<void>(
      "/v1/auth/forgot-password",
      { email, redirect_uri: "cakecity://reset-password" },
      { timeoutMs: AUTH_TIMEOUT_MS },
    ),
  resetPassword: (token: string, password: string) =>
    api.post<void>(
      "/v1/auth/reset-password",
      { token, password },
      { timeoutMs: AUTH_TIMEOUT_MS },
    ),
};
