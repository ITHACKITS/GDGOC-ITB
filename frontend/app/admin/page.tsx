import type { Metadata } from "next";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { PageTransition } from "@/components/PageTransition";
import { getAdminCatalogSnapshot } from "@/frontend/lib/admin-sources";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Registry - Overseas",
  description:
    "Editorial broadsheet registry for scholarship source verification, live HTTPS URL discovery, and human review tracking.",
};

export default async function AdminPage() {
  const initialSnapshot = await getAdminCatalogSnapshot();

  return (
    <PageTransition>
      <AdminDashboardClient initialSnapshot={initialSnapshot} />
    </PageTransition>
  );
}
