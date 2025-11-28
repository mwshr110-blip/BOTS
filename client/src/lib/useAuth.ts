import { useQuery } from "@tanstack/react-query";

interface User {
  id: string;
  username: string;
}

async function fetchUser(): Promise<User | null> {
  try {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user;
  } catch {
    return null;
  }
}

export function useAuth() {
  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchUser,
    retry: false,
  });

  return {
    user: user || null,
    isAuthenticated: !!user,
    isLoading,
  };
}

