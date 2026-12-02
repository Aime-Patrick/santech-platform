import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission } from "@/lib/authorization/permissions";
import { WebsiteContentEditor } from "@/components/website-content/website-content-editor";

export default async function WebsiteContentEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (!hasAnyPermission(actor, ["courses.create", "courses.update"])) notFound();
  const { id } = await params;
  return <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading entry...</div>}><WebsiteContentEditor id={id} /></Suspense>;
}
