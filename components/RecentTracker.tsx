"use client";

import { useEffect } from "react";
import { pushRecent } from "@/lib/recent";

export default function RecentTracker({ name, overall }: { name: string; overall: number | null }) {
  useEffect(() => { pushRecent({ name, overall }); }, [name, overall]);
  return null;
}
