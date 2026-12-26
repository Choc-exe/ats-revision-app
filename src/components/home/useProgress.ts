"use client";

import { useEffect, useState } from "react";
import {
  getChapterResults,
  getDsRecords,
  getMistakesBook,
  getSrsRecords,
  PROGRESS_MERGED,
  type ChapterResult,
  type DsRecord,
  type MistakeRecord,
  type SrsCardRecord,
} from "@/lib/srs-storage";

export interface ChapterCount {
  subjectId: string;
  chapterId: string;
  qcm: number;
  cards: number;
  hasExercises: boolean;
  hasDs: boolean;
}

/** Progression lue dans le navigateur ; « ready » passe à vrai une fois la lecture faite. */
export function useProgress() {
  const [progress, setProgress] = useState({
    ready: false,
    records: {} as Record<string, SrsCardRecord>,
    mistakes: {} as Record<string, MistakeRecord>,
    results: {} as Record<string, ChapterResult>,
    ds: {} as Record<string, DsRecord>,
  });
  const reload = () =>
    setProgress({
      ready: true,
      records: getSrsRecords(),
      mistakes: getMistakesBook(),
      results: getChapterResults(),
      ds: getDsRecords(),
    });
  useEffect(() => {
    reload();
    window.addEventListener(PROGRESS_MERGED, reload);
    return () => window.removeEventListener(PROGRESS_MERGED, reload);
  }, []);
  return { ...progress, reload };
}
