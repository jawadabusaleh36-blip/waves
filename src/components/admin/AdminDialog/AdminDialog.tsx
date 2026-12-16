"use client";

import { CircleAlert, LogOut, Plus, Save, Trash2 } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./AdminDialog.module.css";

const icons = {
  add: Plus,
  publish: Save,
  remove: Trash2,
  leave: LogOut,
  error: CircleAlert,
};

type DialogOptions = {
  kind: keyof typeof icons;
  title: string;
  description: string;
  confirmLabel: string;
};

type Ask = (options: DialogOptions) => Promise<boolean>;
const AdminDialogContext = createContext<Ask | null>(null);

export function useAdminDialog() {
  const ask = useContext(AdminDialogContext);
  if (!ask) throw new Error("Admin dialogs require AdminDialogProvider.");
  return ask;
}

export const discardEditsDialog: DialogOptions = {
  kind: "leave",
  title: "Discard unsaved changes?",
  description: "Changes you made since your last save will be lost.",
  confirmLabel: "Discard changes",
};

export function AdminDialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogOptions | null>(null);
  const resolve = useRef<((accepted: boolean) => void) | null>(null);
  const element = useRef<HTMLDialogElement>(null);
  const initialFocus = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  function ask(options: DialogOptions) {
    if (resolve.current) return Promise.resolve(false);
    return new Promise<boolean>((settle) => {
      resolve.current = settle;
      setDialog(options);
    });
  }

  function finish(accepted: boolean) {
    element.current?.close();
    const settle = resolve.current;
    resolve.current = null;
    setDialog(null);
    settle?.(accepted);
  }

  useEffect(() => {
    if (!dialog || !element.current) return;
    if (!element.current.open) element.current.showModal();
    initialFocus.current?.focus();
  }, [dialog]);

  const Icon = dialog && icons[dialog.kind];
  const isError = dialog?.kind === "error";

  return (
    <AdminDialogContext.Provider value={ask}>
      {children}
      {dialog && Icon && (
        <dialog
          ref={element}
          className={styles.dialog}
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          data-kind={dialog.kind}
          onCancel={(event) => {
            event.preventDefault();
            finish(false);
          }}
        >
          <div className={styles.content}>
            <span className={styles.icon}>
              <Icon size={22} aria-hidden="true" />
            </span>
            <div className={styles.copy}>
              <h2 id={titleId}>{dialog.title}</h2>
              <p id={descriptionId}>{dialog.description}</p>
            </div>
          </div>
          <div className={styles.actions}>
            {!isError && (
              <button ref={initialFocus} type="button" className={styles.cancel} onClick={() => finish(false)}>
                Cancel
              </button>
            )}
            <button
              ref={isError ? initialFocus : undefined}
              type="button"
              className={styles.confirm}
              onClick={() => finish(true)}
            >
              {dialog.confirmLabel}
            </button>
          </div>
        </dialog>
      )}
    </AdminDialogContext.Provider>
  );
}
