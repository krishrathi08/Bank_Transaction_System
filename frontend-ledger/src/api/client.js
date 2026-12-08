export function getFriendlyErrorMessage(error) {
  if (error instanceof TypeError) {
    return "The backend service is not reachable. Start the backend on http://localhost:3000 and try again.";
  }

  return error.message || "Request failed";
}

export async function apiRequest(path, options = {}, token = "") {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Request failed");
    error.status = response.status;
    throw error;
  }

  return data;
}
