import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { AdminVaultLogin } from "@/components/AdminVaultLogin";
import { PageTransition } from "@/components/PageTransition";
import { getAdminCatalogSnapshot } from "@/frontend/lib/admin-sources";
import { getAdminSessionFromCookieStore } from "@/frontend/lib/auth-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Curator Vault - Overseas",
  description:
    "Restricted scholarship source verification desk, live HTTPS URL discovery, and human review tracking.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const adminSession = await getAdminSessionFromCookieStore(cookieStore);

  if (!adminSession || adminSession.role !== "admin") {
    return (
      <PageTransition>
        <AdminVaultLogin />
      </PageTransition>
    );
  }

  const initialSnapshot = await getAdminCatalogSnapshot();

  return (
    <PageTransition>
      <AdminDashboardClient
        initialSnapshot={initialSnapshot}
        adminEmail={adminSession.email}
        adminExpiresAt={new Date(adminSession.exp * 1000).toISOString()}
      />
    </PageTransition>
  );
}
