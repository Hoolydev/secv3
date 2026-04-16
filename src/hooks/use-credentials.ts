"use client";

import { useState, useEffect, useCallback } from "react";

export interface MaskedCredential {
  id: string;
  service: string;
  config: Record<string, string>;
  updatedAt: string;
}

export function useCredentials() {
  const [credentials, setCredentials] = useState<MaskedCredential[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCredentials = useCallback(async () => {
    try {
      const res = await fetch("/api/credentials");
      if (res.ok) setCredentials(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCredentials();
  }, [fetchCredentials]);

  const saveCredential = async (service: string, config: Record<string, string>) => {
    const res = await fetch("/api/credentials", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service, config }),
    });
    if (res.ok) {
      await fetchCredentials();
      return true;
    }
    return false;
  };

  const deleteCredential = async (service: string) => {
    const res = await fetch("/api/credentials", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service }),
    });
    if (res.ok) {
      await fetchCredentials();
      return true;
    }
    return false;
  };

  return { credentials, loading, saveCredential, deleteCredential, refetch: fetchCredentials };
}
