"use client";

import { useEffect, useState } from "react";
import { getSession } from "@/lib/concours";
import { getProfile, onProfileChange, type Profile } from "@/lib/profile";

/** Profil lu dans le navigateur ; « ready » passe à vrai une fois la lecture faite. */
export function useProfile() {
  const [state, setState] = useState<{ ready: boolean; profile: Profile }>({ ready: false, profile: {} });
  useEffect(() => {
    setState({ ready: true, profile: getProfile() });
    return onProfileChange((profile) => setState({ ready: true, profile }));
  }, []);
  return { ...state, session: getSession(state.profile.session) };
}
