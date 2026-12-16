"use client";

import { usePathname } from "next/navigation";
import { startTransition, Suspense, useId, useRef, useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  ExternalLink,
  House,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  Wrench,
  X,
} from "lucide-react";
import { logout } from "@/app/admin-e8ce6d957796/actions";
import { discardEditsDialog, useAdminDialog } from "@/components/admin/AdminDialog/AdminDialog";
import AdminLink from "@/components/admin/AdminLink";
import { hasUnsavedChanges } from "@/components/admin/useDraft";
import Logo from "@/components/ui/Logo/Logo";
import styles from "./AdminSidebar.module.css";

const LINKS = [
  { href: "/admin-e8ce6d957796", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin-e8ce6d957796/home", label: "Home page", icon: House },
  { href: "/admin-e8ce6d957796/about", label: "About page", icon: Info },
  { href: "/admin-e8ce6d957796/services", label: "Services", icon: Wrench },
  { href: "/admin-e8ce6d957796/works", label: "Works", icon: BriefcaseBusiness },
  { href: "/admin-e8ce6d957796/contact", label: "Contact & socials", icon: Phone },
  { href: "/admin-e8ce6d957796/health", label: "Website health", icon: Activity },
  { href: "/admin-e8ce6d957796/settings", label: "Login settings", icon: KeyRound },
];

/** The page links, highlighting the current one. */
function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate: () => void }) {
  return (
    <ul className={styles.links}>
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = pathname === href || (!exact && pathname.startsWith(`${href}/`));
        return (
          <li key={href}>
            <AdminLink
              href={href}
              className={styles.link}
              aria-current={active ? "page" : undefined}
              onFollow={onNavigate}
            >
              <Icon size={17} aria-hidden="true" />
              {label}
            </AdminLink>
          </li>
        );
      })}
    </ul>
  );
}

function CurrentNavLinks({ onNavigate }: { onNavigate: () => void }) {
  return <NavLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

export default function AdminSidebar() {
  const ask = useAdminDialog();
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    if (!expanded) return;
    setExpanded(false);
    toggle.current?.focus();
  }

  return (
    <aside
      className={styles.sidebar}
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          event.preventDefault();
          closeMenu();
        }
      }}
    >
      <div className={styles.bar}>
        <AdminLink
          href="/admin-e8ce6d957796"
          className={styles.brand}
          onFollow={closeMenu}
        >
          <Logo size={36} />
          <span>
            Professional Waves
            <small>Site admin</small>
          </span>
        </AdminLink>

        <button
          ref={toggle}
          type="button"
          className={styles.toggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          Menu
        </button>
      </div>

      <div id={panelId} className={styles.panel} data-expanded={expanded}>
        <nav aria-label="Admin">
          {/* The links render first, then highlight once the address is known. */}
          <Suspense fallback={<NavLinks pathname="" onNavigate={closeMenu} />}>
            <CurrentNavLinks onNavigate={closeMenu} />
          </Suspense>
        </nav>

        <div className={styles.footer}>
          <a href="/" target="_blank" rel="noopener noreferrer" className={styles.link}>
            <ExternalLink size={17} aria-hidden="true" />
            View site
          </a>
          <form
            action={logout}
            onSubmit={async (event) => {
              if (!hasUnsavedChanges()) return;
              event.preventDefault();
              if (await ask({
                ...discardEditsDialog,
                title: "Discard changes and log out?",
                confirmLabel: "Discard and log out",
              })) startTransition(() => logout());
            }}
          >
            <button type="submit" className={styles.link}>
              <LogOut size={17} aria-hidden="true" />
              Log out
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
