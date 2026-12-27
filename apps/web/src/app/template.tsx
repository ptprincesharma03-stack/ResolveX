"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [phaseKey, setPhaseKey] = useState(pathname);

  useEffect(() => {
    setPhaseKey(pathname);
  }, [pathname]);

  return (
    <div key={phaseKey} className="route-transition min-h-screen w-full">
      {children}
    </div>
  );
}