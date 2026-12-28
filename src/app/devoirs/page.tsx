import React from "react";
import type { Metadata } from "next";
import { ATS_CURRICULUM } from "@/lib/curriculum";
import { getMdxContent } from "@/lib/content-loader";
import { durationMinutes } from "@/lib/ds";
import MockExamLink from "@/components/exam/MockExamLink";
import HomeworkList from "@/components/home/HomeworkList";

export const metadata: Metadata = { title: "Devoirs surveillés" };

export default function HomeworkPage() {
  const subjects = ATS_CURRICULUM.map((subject) => ({
    id: subject.id as string,
    title: subject.title,
    items: subject.chapters.flatMap((chapter) => {
      const data = getMdxContent(subject.id, chapter.id, "ds");
      if (!data) return [];
      const topic = String(data.frontmatter.title ?? chapter.title).replace(/^(DS n°\d+|DS|Devoir|Dissertation)\s*[—:]\s*/, "");
      return [
        {
          chapterId: chapter.id,
          number: chapter.number,
          chapter: chapter.title,
          topic,
          minutes: durationMinutes(String(data.frontmatter.duration ?? "1h30")),
        },
      ];
    }),
  }));
  return (
    <div className="page-narrow space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Devoirs surveillés</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Un vrai DS par chapitre : la durée, la longueur et le niveau du concours, avec chrono, corrigé et barème. Note-toi à
          la fin : l&apos;agent de révision en tient compte.
        </p>
      </header>
      <MockExamLink />
      <HomeworkList subjects={subjects} />
    </div>
  );
}
