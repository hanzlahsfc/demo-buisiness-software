"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./ui";
import { useStore } from "@/lib/store";

interface NavItem {
  href: string;
  label: string;
  urdu: string;
  icon: IconName;
}

interface NavGroup {
  label: string;
  urdu: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    label: "Overview",
    urdu: "جائزہ",
    items: [{ href: "/", label: "Dashboard", urdu: "ڈیش بورڈ", icon: "dashboard" }],
  },
  {
    label: "Sales",
    urdu: "فروخت",
    items: [
      { href: "/sales", label: "Sales invoices", urdu: "بل", icon: "cart" },
      { href: "/customers", label: "Customers", urdu: "گاہک", icon: "users" },
      { href: "/receipts", label: "Receipts", urdu: "وصولی", icon: "wallet" },
    ],
  },
  {
    label: "Purchases",
    urdu: "خریداری",
    items: [
      { href: "/purchases", label: "Purchase bills", urdu: "بل", icon: "truck" },
      { href: "/suppliers", label: "Suppliers", urdu: "سپلائر", icon: "bag" },
      { href: "/payments", label: "Payments", urdu: "ادائیگی", icon: "bank" },
    ],
  },
  {
    label: "Stock",
    urdu: "اسٹاک",
    items: [{ href: "/items", label: "Items & stock", urdu: "اشیاء", icon: "box" }],
  },
  {
    label: "Finance",
    urdu: "حسابات",
    items: [
      { href: "/expenses", label: "Expenses", urdu: "اخراجات", icon: "receipt" },
      { href: "/accounts", label: "Accounts", urdu: "کھاتہ", icon: "book" },
      { href: "/reports", label: "Reports", urdu: "رپورٹ", icon: "chart" },
    ],
  },
  {
    label: "System",
    urdu: "سیٹنگ",
    items: [{ href: "/settings", label: "Settings", urdu: "ترتیبات", icon: "sliders" }],
  },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="nav">
      {GROUPS.map((group) => (
        <div className="nav-group" key={group.label}>
          <div className="nav-label">
            <span>{group.label}</span>
            <span className="ur">{group.urdu}</span>
          </div>
          {group.items.map((item) => {
            const active =
              item.href === "/" ? path === "/" : path === item.href || path.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? "active" : ""}`}
                onClick={onNavigate}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  const { db } = useStore();
  return (
    <div className="brand">
      <span className="brand-mark">BG</span>
      {!compact ? (
        <div className="brand-text">
          <div className="brand-name">{db.company.name}</div>
          <div className="brand-sub">{db.company.tagline}</div>
        </div>
      ) : null}
    </div>
  );
}

const BOTTOM: NavItem[] = [
  { href: "/", label: "Home", urdu: "", icon: "dashboard" },
  { href: "/sales", label: "Sales", urdu: "", icon: "cart" },
  { href: "/purchases", label: "Purchases", urdu: "", icon: "truck" },
  { href: "/items", label: "Stock", urdu: "", icon: "box" },
  { href: "/reports", label: "Reports", urdu: "", icon: "chart" },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { db, ready } = useStore();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    setDrawer(false);
  }, [path]);

  if (!ready) {
    return (
      <div className="boot-screen">
        <span className="brand-mark">BG</span>
        <div className="boot-title">Business Suite</div>
        <div className="boot-text">Loading your workspace…</div>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <NavList />
        <div className="nav-foot">
          <strong>{db.company.name}</strong>
          {db.company.city} · {ready ? "Local workspace" : "Loading"}
        </div>
      </aside>

      <div className={`mobile-drawer ${drawer ? "open" : ""}`} onClick={() => setDrawer(false)}>
        <div className="panel" onClick={(e) => e.stopPropagation()}>
          <Brand />
          <NavList onNavigate={() => setDrawer(false)} />
        </div>
      </div>

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn mobile-only"
            aria-label="Open menu"
            onClick={() => setDrawer(true)}
          >
            <Icon name="menu" />
          </button>
          <div className="topbar-title">
            <h1>{db.company.name}</h1>
            <p>
              {db.company.tagline} · {db.company.city}
            </p>
          </div>
          <div className="topbar-spacer" />
          <div className="topbar-actions">
            <Link href="/sales/new" className="btn primary sm">
              <Icon name="plus" />
              <span className="hide-xs">New sale</span>
            </Link>
            <Link href="/purchases/new" className="btn sm">
              <Icon name="plus" />
              <span className="hide-xs">Purchase</span>
            </Link>
          </div>
        </header>

        <main className="content">{children}</main>

        <nav className="bottom-nav">
          {BOTTOM.map((item) => {
            const active =
              item.href === "/" ? path === "/" : path === item.href || path.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : ""}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
