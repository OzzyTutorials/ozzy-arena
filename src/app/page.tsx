import {Home} from "@/components/pilot/HomePilot";
import {pilots} from "@/lib/pilots";
import type { Metadata } from "next";
import { ArenaHomeClient } from "@/components/shell/ArenaHomeClient";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function ArenaHomePage() {
  return pilots?<Home/>:<ArenaHomeClient />;
}
