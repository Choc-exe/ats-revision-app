"use client";

import React from "react";
import { Search } from "lucide-react";
import { OPEN_SEARCH } from "./SearchModal";

export default function OpenSearchButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}
      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
    >
      <Search className="w-4 h-4" /> Rechercher
    </button>
  );
}
