"use client";

import { useEffect, useState, useTransition } from "react";
import type { SaveResult } from "@/app/admin-e8ce6d957796/actions";

// How many editors on screen have unsaved changes; in-app links ask before leaving.
let unsavedEditors = 0;

export function hasUnsavedChanges() {
  return unsavedEditors > 0;
}

/**
 * Local working copy of a piece of content. `update` takes a function that
 * edits a copy in place, so nested fields can be changed without spreading
 * every level by hand.
 */
export function useDraft<T>(
  initial: T,
  persist: (value: T) => Promise<SaveResult>,
  /** Outcome to show on arrival, e.g. after a save moved the editor to a new address. */
  initialResult: SaveResult | null = null,
) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [result, setResult] = useState<SaveResult | null>(initialResult);
  const [saving, startSaving] = useTransition();
  const dirty = value !== saved;

  function update(change: (draft: T) => void) {
    setValue((previous) => {
      const next = structuredClone(previous);
      change(next);
      return next;
    });
  }

  function save() {
    const snapshot = value;
    startSaving(async () => {
      const outcome = await persist(snapshot);
      setResult(outcome);
      if (outcome.ok) setSaved(snapshot);
    });
  }

  useEffect(() => {
    if (!dirty) return;
    unsavedEditors += 1;
    return () => {
      unsavedEditors -= 1;
    };
  }, [dirty]);

  return { value, update, dirty, save, saving, result };
}
