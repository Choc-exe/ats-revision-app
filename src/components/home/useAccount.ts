"use client";

import { useEffect, useState } from "react";
import { getAccount, onAccountChange, type Account } from "@/lib/sync";

/** Compte ouvert sur cet appareil ; « ready » passe à vrai une fois la lecture faite. */
export function useAccount() {
  const [state, setState] = useState<{ ready: boolean; account: Account | null }>({ ready: false, account: null });
  useEffect(() => {
    const read = () => setState({ ready: true, account: getAccount() });
    read();
    return onAccountChange(read);
  }, []);
  return state;
}
