"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  const navItems = [
    { name: "Dashboard", href: "/dashboard" },
    { name: "Events", href: "/events" },
    { name: "History", href: "/history" },
    { name: "Media", href: "/media" },
    { name: "Songs", href: "/songs" },
    { name: "Tools", href: "/tools" },
  ];

  return (
    <div
      className={`fixed inset-0 bg-black bg-opacity-40 z-40 transition-opacity ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      onClick={onClose}
    >
      <div
        className={`absolute left-0 top-0 h-full w-64 bg-slate-900 text-white p-4 transform transition-transform ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold mb-6 px-4 border-b border-slate-800 pb-4">Menu</h2>

        <nav className="space-y-2 text-sm">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose} // Closes sidebar when link is clicked
                className={`block px-4 py-2 rounded transition-colors ${
                  isActive 
                    ? "bg-indigo-600 text-white font-semibold" 
                    : "text-slate-300 hover:bg-slate-700"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}