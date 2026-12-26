"use client";

import { useEffect } from "react";
import { startSync } from "@/lib/sync";

/** Synchronise la progression quand un compte est ouvert ; ne fait rien pour un invité. */
export default function AccountSync() {
  useEffect(startSync, []);
  return null;
}
