"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MaterialIcon } from "@/components/ui/material-symbol";

export function FooterGroup({ title, links }: {
  title: string;
  links: { href: string; label: string }[];
}) {
  const id = useId();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <nav className="jp-footer-navigation jp-footer-group" aria-label={title} data-open={open}>
      <h2 className="jp-footer-group-title">
        <span>{title}</span>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
          {title}<MaterialIcon name="keyboard_arrow_down" size={18} />
        </button>
      </h2>
      <ul id={id}>
        {links.map(link => <li key={link.href + link.label}>
          <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>{link.label}</Link>
        </li>)}
      </ul>
    </nav>
  );
}
