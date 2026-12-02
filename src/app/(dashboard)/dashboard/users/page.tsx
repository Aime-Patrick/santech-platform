import { requirePermission, hasPermission } from "@/lib/authorization/permissions";
import { listAdminRoles, listAdminUsers } from "@/lib/services/admin-service";
import { PageHeader } from "@/components/shared/page-header";
import { UsersDataTable } from "@/components/users/users-data-table";
import { InviteUserDialog } from "@/components/dashboard/invite-user-dialog";

export default async function UsersPage() {
  const actor = await requirePermission("users.view");
  const [users, roles] = await Promise.all([listAdminUsers(), listAdminRoles()]);
  const canManage = hasPermission(actor, "users.manage");

  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        description="Manage account status and access assignments from one operational view."
        actions={canManage ? <InviteUserDialog roles={roles.filter((r) => r.isActive)} /> : undefined}
      />

      {!canManage ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You have read-only access. An administrator can change status and role assignments.
        </p>
      ) : null}

      <UsersDataTable
        users={users}
        roles={roles.filter((r) => r.isActive)}
        canManage={canManage}
      />
    </section>
  );
}
