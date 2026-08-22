"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MobileNav() {
  const pathname = usePathname();

  const navItems = [
    { name: "Home", href: "/dashboard", icon: "🏠" },
    { name: "Songs", href: "/songs", icon: "🎵" },
    { name: "Media", href: "/media", icon: "🎬" },
    { name: "Tools", href: "/tools", icon: "🧰" },
    { name: "Events", href: "/events", icon: "📅" },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-300 shadow-md flex justify-around py-2 z-50">
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center transition-colors ${
              isActive ? "text-indigo-600" : "text-slate-500"
            }`}
          >
            <span className="text-lg">{item.icon}</span>
            <span className={`text-[10px] font-medium ${isActive ? "font-bold" : ""}`}>
              {item.name}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}