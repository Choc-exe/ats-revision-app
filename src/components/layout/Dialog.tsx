"use client";

import React, { useEffect, useId, type RefObject } from "react";
import { X } from "lucide-react";

interface DialogProps {
  /** Le parent garde la référence : « dialog.current?.close() » ferme la fenêtre. */
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  help?: React.ReactNode;
  /** Bas de la fenêtre, toujours visible. */
  footer?: React.ReactNode;
  onClose: () => void;
  /** Largeur maximale, et disposition du contenu qui défile. */
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/** Fenêtre par-dessus la page. Échap, la croix ou un clic à côté la ferment. */
export default function Dialog({ dialog, title, help, footer, onClose, className = "max-w-5xl", bodyClassName = "py-4", children }: DialogProps) {
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, [dialog]);
  const line = "border-slate-200 dark:border-slate-800";

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`m-auto w-[calc(100vw-1.5rem)] ${className} max-h-[calc(100dvh-1.5rem)] open:flex flex-col overflow-hidden rounded-2xl border ${line} bg-white dark:bg-slate-900 p-0 text-left text-slate-900 dark:text-white shadow-2xl backdrop:bg-slate-950/60`}
    >
      <header className={`shrink-0 flex items-start justify-between gap-4 border-b ${line} px-4 sm:px-6 py-4`}>
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-extrabold leading-snug">
            {title}
          </h2>
          {help && <p className="text-sm text-slate-600 dark:text-slate-400">{help}</p>}
        </div>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Fermer"
          className="shrink-0 -m-1.5 p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>
      <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 ${bodyClassName}`}>{children}</div>
      {footer && <footer className={`shrink-0 flex items-center justify-between gap-4 border-t ${line} px-4 sm:px-6 py-3 sm:py-4`}>{footer}</footer>}
    </dialog>
  );
}
