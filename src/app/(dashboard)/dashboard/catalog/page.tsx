import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyPermission, hasPermission } from "@/lib/authorization/permissions";
import { CatalogDashboard } from "@/components/catalog/catalog-dashboard";

export default async function CatalogPage() {
  const actor = await getCurrentUser();
  if (!actor) redirect("/login");
  if (!hasAnyPermission(actor, ["courses.create", "courses.update"])) notFound();

  return (
    <CatalogDashboard
      canCreate={hasPermission(actor, "courses.create")}
      canManage={hasPermission(actor, "courses.update")}
      canDelete={hasPermission(actor, "courses.delete")}
    />
  );
}
