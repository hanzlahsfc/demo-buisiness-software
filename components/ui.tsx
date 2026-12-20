"use client";

import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/* ------------------------------------------------------------------ */
/* icons                                                               */
/* ------------------------------------------------------------------ */

const PATHS: Record<string, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="9" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="1.6" />
      <rect x="13.5" y="12" width="7.5" height="9" rx="1.6" />
      <rect x="3" y="15.5" width="7.5" height="5.5" rx="1.6" />
    </>
  ),
  cart: (
    <>
      <circle cx="9.5" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2.5 3.5h3l2.3 10.8a1.9 1.9 0 0 0 1.9 1.5h7.6a1.9 1.9 0 0 0 1.9-1.5L21 7.5H6" />
    </>
  ),
  truck: (
    <>
      <path d="M2.5 6.5h11v9h-11z" />
      <path d="M13.5 10h4l3.5 3.5v2h-7.5" />
      <circle cx="6.5" cy="18" r="1.6" />
      <circle cx="17.5" cy="18" r="1.6" />
    </>
  ),
  box: (
    <>
      <path d="M21 8.5 12 3.5 3 8.5v7L12 20.5l9-5z" />
      <path d="M3 8.5l9 5 9-5" />
      <path d="M12 13.5v7" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.6 20a6.4 6.4 0 0 1 12.8 0" />
      <path d="M16.2 5.4a3.2 3.2 0 0 1 0 5.4" />
      <path d="M17.6 20a6 6 0 0 0-1.8-4.3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5z" />
      <path d="M3 8.2h18" />
      <circle cx="16.6" cy="13.4" r="1.15" />
    </>
  ),
  receipt: (
    <>
      <path d="M5.5 3h13v18l-2.6-1.7-2.4 1.7-2.5-1.7-2.5 1.7L5.5 21z" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10.5" />
      <path d="M10 20V4" />
      <path d="M16 20v-6.5" />
      <path d="M2.5 21h19" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <circle cx="9" cy="7" r="2.1" />
      <circle cx="15.5" cy="12" r="2.1" />
      <circle cx="8" cy="17" r="2.1" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  x: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.8" />
      <path d="M20 20l-3.6-3.6" />
    </>
  ),
  print: (
    <>
      <path d="M6.5 9V3.5h11V9" />
      <rect x="3" y="9" width="18" height="8" rx="2" />
      <path d="M6.5 17h11v3.5h-11z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16" />
      <path d="M9.5 7V4h5v3" />
      <path d="M6.5 7l.9 13h9.2l.9-13" />
    </>
  ),
  chevronLeft: <path d="M14.5 6l-6 6 6 6" />,
  chevronRight: <path d="M9.5 6l6 6-6 6" />,
  chevronDown: <path d="M6 9.5l6 6 6-6" />,
  arrowUpRight: (
    <>
      <path d="M7 17L17 7" />
      <path d="M8 7h9v9" />
    </>
  ),
  arrowDownLeft: (
    <>
      <path d="M17 7L7 17" />
      <path d="M16 17H7V8" />
    </>
  ),
  check: <path d="M4.5 12.5l4.8 4.8L19.5 7" />,
  alert: (
    <>
      <path d="M12 3.2l9 16H3z" />
      <path d="M12 9.5v4.6" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  download: (
    <>
      <path d="M12 3.5v11.5" />
      <path d="M7.5 11l4.5 4.5L16.5 11" />
      <path d="M4 20.5h16" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V3.5" />
      <path d="M7.5 8L12 3.5 16.5 8" />
      <path d="M4 20.5h16" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.2l3.2 1.9" />
    </>
  ),
  file: (
    <>
      <path d="M6 3.5h8l4.5 4.5v12.5H6z" />
      <path d="M14 3.5V8h4.5" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.2A2.2 2.2 0 0 1 6.2 3h13v15.5H6.2A2.2 2.2 0 0 0 4 20.7z" />
      <path d="M4 20.7h15.2V21H6.2" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3.5v17" />
      <path d="M6.5 20.5h11" />
      <path d="M4 7.5h16" />
      <path d="M4 7.5l-2.2 5.4a3.4 3.4 0 0 0 6.4 0z" />
      <path d="M20 7.5l2.2 5.4a3.4 3.4 0 0 1-6.4 0z" />
    </>
  ),
  bank: (
    <>
      <path d="M3 10l9-6.2 9 6.2" />
      <path d="M5.2 10v8" />
      <path d="M9.6 10v8" />
      <path d="M14.4 10v8" />
      <path d="M18.8 10v8" />
      <path d="M3 21h18" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4.2L20 8.2 15.8 4 4 15.8z" />
      <path d="M14.2 5.8l4 4" />
    </>
  ),
  filter: <path d="M3.5 5h17l-6.8 8v6l-3.4 1.6v-7.6z" />,
  refresh: (
    <>
      <path d="M20.2 11.2A8.2 8.2 0 1 0 18 17.4" />
      <path d="M20.2 4.8v6.4h-6.4" />
    </>
  ),
  phone: (
    <path d="M5.2 3.5h3.3l1.9 4.8-2.2 1.5a12.4 12.4 0 0 0 6 6l1.5-2.2 4.8 1.9v3.3a2.2 2.2 0 0 1-2.4 2.2A16.4 16.4 0 0 1 3 5.9a2.2 2.2 0 0 1 2.2-2.4z" />
  ),
  pin: (
    <>
      <path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.6" />
    </>
  ),
  trendUp: (
    <>
      <path d="M3 17l6-6 4 4 7-7" />
      <path d="M15 8h5v5" />
    </>
  ),
  trendDown: (
    <>
      <path d="M3 7l6 6 4-4 7 7" />
      <path d="M15 16h5v-5" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1.2 12.5H6.2z" />
      <path d="M9 8V5.5a3 3 0 0 1 6 0V8" />
    </>
  ),
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* buttons                                                             */
/* ------------------------------------------------------------------ */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  block?: boolean;
};

export function Button({
  variant = "default",
  size = "md",
  icon,
  block,
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const cls = [
    "btn",
    variant !== "default" ? variant : "",
    size !== "md" ? size : "",
    block ? "block" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button type="button" className={cls} {...rest}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* layout primitives                                                   */
/* ------------------------------------------------------------------ */

export function PageHead({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      <div className="spacer" />
      {actions ? <div className="row wrap">{actions}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
  pad = false,
  style,
}: {
  children: ReactNode;
  className?: string;
  pad?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {pad ? <div className="card-body">{children}</div> : children}
    </section>
  );
}

export function CardHead({
  title,
  sub,
  actions,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="card-head">
      <div className="grow">
        <h3>{title}</h3>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  );
}

export function Stat({
  label,
  value,
  foot,
  icon,
  tone = "",
  small,
}: {
  label: string;
  value: ReactNode;
  foot?: ReactNode;
  icon?: IconName;
  tone?: "" | "red" | "amber" | "blue" | "violet";
  small?: string;
}) {
  return (
    <div className="kpi">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {icon ? (
          <span className={`kpi-ico ${tone}`}>
            <Icon name={icon} />
          </span>
        ) : null}
      </div>
      <div className="kpi-value">
        {value}
        {small ? <small>{small}</small> : null}
      </div>
      {foot ? <div className="kpi-foot">{foot}</div> : null}
    </div>
  );
}

export function Badge({
  children,
  tone = "",
  dot,
}: {
  children: ReactNode;
  tone?: "" | "green" | "red" | "amber" | "blue" | "violet" | "teal";
  dot?: boolean;
}) {
  return <span className={`badge ${tone} ${dot ? "dot" : ""}`}>{children}</span>;
}

export function Avatar({ name, tone = "" }: { name: string; tone?: "" | "blue" | "amber" | "violet" | "red" }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?";
  return <span className={`avatar ${tone}`}>{initials}</span>;
}

export function Empty({
  icon = "file",
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-ico">
        <Icon name={icon} />
      </span>
      <h4>{title}</h4>
      {text ? <p>{text}</p> : null}
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "wide" | "xwide";
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      document.body.classList.remove("modal-open");
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal ${size === "wide" ? "wide" : size === "xwide" ? "xwide" : ""}`}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-head">
          <div className="grow">
            <h3>{title}</h3>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Delete",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            icon="trash"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p style={{ fontSize: 13.5, color: "var(--ink-2)", lineHeight: 1.6 }}>{message}</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* tabs + inputs                                                       */
/* ------------------------------------------------------------------ */

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className={value === t.id ? "active" : ""}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {typeof t.count === "number" ? <span className="muted tiny"> ({t.count})</span> : null}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="search">
      <Icon name="search" />
      <input
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`field ${className}`}>
      {label ? <label>{label}</label> : null}
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Notice({
  tone = "info",
  icon = "alert",
  children,
}: {
  tone?: "info" | "warn" | "good";
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div className={`notice ${tone === "warn" ? "warn" : tone === "good" ? "good" : ""}`}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}
