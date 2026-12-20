type PasswordConstructor = new (data: {
  id: string;
  password: string;
}) => Credential;

export async function finishPasswordEntry(username: string, password: string) {
  // Reset links have no confirmed username. Leave them to browser autofill.
  if (!username.trim() || !password || !window.isSecureContext) return;
  try {
    const { PasswordCredential } = window as Window & {
      PasswordCredential?: PasswordConstructor;
    };
    if (PasswordCredential && navigator.credentials?.store) {
      // Navigation should not wait for the user to answer the browser prompt.
      void navigator.credentials
        .store(new PasswordCredential({ id: username.trim(), password }))
        .catch(() => undefined);
    }
  } catch {
    // Unsupported contexts and declined save prompts don't affect auth.
  }
}
