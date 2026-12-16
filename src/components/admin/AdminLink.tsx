"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { discardEditsDialog, useAdminDialog } from "./AdminDialog/AdminDialog";
import { hasUnsavedChanges } from "./useDraft";

type AdminLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
  onFollow?: () => void;
};

/** A link inside the admin that asks before discarding unsaved edits. */
export default function AdminLink({ href, onFollow, replace, scroll, ...props }: AdminLinkProps) {
  const ask = useAdminDialog();
  const router = useRouter();

  return (
    <Link
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onNavigate={(event) => {
        if (!hasUnsavedChanges()) {
          onFollow?.();
          return;
        }

        event.preventDefault();
        void ask(discardEditsDialog).then((accepted) => {
          if (!accepted) return;
          onFollow?.();
          if (replace) router.replace(href, { scroll });
          else router.push(href, { scroll });
        });
      }}
    />
  );
}
