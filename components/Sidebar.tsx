"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Sidebar() {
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
    <aside className="w-56 bg-slate-900 text-white min-h-screen p-4 flex flex-col justify-between border-r border-slate-700 hidden lg:flex">
      <div>
        <h2 className="text-lg font-semibold mb-6 px-4">Karaoke Portal</h2>

        <nav className="space-y-2 text-sm">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-4 py-2 rounded transition-colors ${
                  isActive 
                    ? "bg-indigo-600 text-white font-semibold shadow-sm" 
                    : "text-slate-300 hover:bg-slate-700 hover:text-white"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex justify-center items-center mt-6">
        <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold">
          N
        </div>
      </div>
    </aside>
  );
}