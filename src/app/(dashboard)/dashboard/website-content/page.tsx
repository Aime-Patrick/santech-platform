import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission } from "@/lib/authorization/permissions";
import { WebsiteContentDashboard } from "@/components/website-content/website-content-dashboard";

export default async function WebsiteContentPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (!hasAnyPermission(actor, ["courses.create", "courses.update"])) notFound();
  const params = await searchParams;
  if (!params.type) redirect("/dashboard/website-content?type=certificate");
  return <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading collection...</div>}><WebsiteContentDashboard /></Suspense>;
}
