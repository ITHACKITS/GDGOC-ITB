import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { PageTransition } from "@/components/PageTransition";
import { getAdminCatalogSnapshot } from "@/frontend/lib/admin-sources";
import { getAdminSessionFromCookieStore } from "@/frontend/lib/auth-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin - Overseas",
  description:
    "Restricted scholarship source verification desk and catalog management.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const adminSession = await getAdminSessionFromCookieStore(cookieStore);

  if (!adminSession || adminSession.role !== "admin") {
    redirect("/login");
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
