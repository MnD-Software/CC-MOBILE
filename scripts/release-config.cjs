const EAS_PROJECT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function releaseProblems(
  environment,
  profile = environment.CAKECITY_BUILD_PROFILE ||
    environment.EAS_BUILD_PROFILE ||
    "production",
  committedProjectId = "",
) {
  const problems = [];
  if (environment.EXPO_PUBLIC_PURCHASE_TEST_URL) {
    problems.push(
      "EXPO_PUBLIC_PURCHASE_TEST_URL is local-only; remove it before an EAS or production build.",
    );
  }
  if (environment.EXPO_PUBLIC_LOCAL_REVIEW === "1") {
    problems.push(
      "EXPO_PUBLIC_LOCAL_REVIEW is local-only; remove it before an EAS or production build.",
    );
  }
  const api = environment.EXPO_PUBLIC_API_URL?.trim() || "";
  if (api || profile === "production" || profile === "beta") {
    try {
      const url = new URL(api);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        /^(localhost|127\.|\[::1\])|(^|\.)example\.|\.invalid$/i.test(
          url.hostname,
        )
      )
        throw new Error();
    } catch {
      problems.push(
        "Set a deployed HTTPS EXPO_PUBLIC_API_URL without credentials, query parameters or fragments.",
      );
    }
  }
  if (profile === "beta" && api) {
    try {
      const productionApi =
        require("../eas.json").build.production.env.EXPO_PUBLIC_API_URL;
      const target = new URL(api);
      if (target.pathname !== "/") {
        problems.push("Use the beta API origin without a path such as /v1.");
      }
      if (
        target.hostname.replace(/\.+$/, "") === new URL(productionApi).hostname
      ) {
        problems.push(
          "The beta profile requires an isolated sandbox API; the live API host is forbidden.",
        );
      }
    } catch {
      // Invalid API URLs are reported above.
    }
  }
  const projectId =
    environment.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || committedProjectId;
  if (
    (profile === "production" || profile === "beta") &&
    !EAS_PROJECT_ID.test(projectId)
  ) {
    problems.push(
      "Set the real EXPO_PUBLIC_EAS_PROJECT_ID for production push/build identity.",
    );
  }
  return problems;
}
module.exports = { releaseProblems };
