import { api } from "@/api/client";
import { getStorageItem } from "@/auth/secure-storage";
import type OrderActivity from "./CakeCityOrderActivity";

const endpoint = "/v1/account/live-activities";

// ActivityKit tokens are per activity and can rotate independently of sign-in.
// Native builds without push support return no token and keep local tracking.
export function bindActivity(
  instance: ReturnType<typeof OrderActivity.start>,
  reference: string,
) {
  const id = instance.getId();
  let stopped = false;
  let registered = "";
  let pending = "";
  let attempted = false;
  let retryAt = 0;
  let writes = Promise.resolve();
  const register = (token: string | null) => {
    if (stopped || !token || pending === token || registered === token) return;
    pending = token;
    writes = writes
      .then(async () => {
        if (stopped || pending !== token) return;
        const session = await getStorageItem("cakecity.refresh-token");
        if (!session || stopped || pending !== token) return;
        attempted = true;
        const result = await api.post<{ enabled: boolean }>(
          endpoint,
          {
            activity_id: id,
            reference,
            push_token: token,
            refresh_token: session,
          },
          { auth: true },
        );
        if (result.enabled) registered = token;
        else retryAt = Date.now() + 10 * 60_000;
      })
      .catch(() => {
        retryAt = Date.now() + 60_000;
      })
      .finally(() => {
        if (pending === token) pending = "";
      });
  };
  const subscription = instance.addPushTokenListener((event) => {
    if (event.activityId === id) register(event.pushToken);
  });
  function refresh() {
    if (stopped || pending || Date.now() < retryAt) return;
    retryAt = Date.now() + 60_000;
    void instance
      .getPushToken()
      .then(register)
      .catch(() => undefined);
  }
  refresh();
  return {
    refresh,
    stop() {
      if (stopped) return;
      stopped = true;
      subscription.remove();
      if (attempted)
        void writes
          .then(() =>
            api.delete(endpoint + "/" + encodeURIComponent(id), { auth: true }),
          )
          .catch(() => undefined);
    },
  };
}
