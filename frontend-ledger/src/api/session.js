const TOKEN_KEY = "ledger_token";
const USER_KEY = "ledger_user";

export function getStoredSession() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);

  if (!token || !rawUser) {
    return { token: "", user: null };
  }

  try {
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: "", user: null };
  }
}

export function storeSession(session) {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
