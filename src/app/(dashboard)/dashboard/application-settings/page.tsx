import { CreditCard } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/authorization/permissions";
import { EmptyState } from "@/components/dashboard/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ApplicationPaymentSettingsForm } from "@/features/application-settings/components/application-payment-settings-form";

export default async function ApplicationSettingsPage() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user, "applications.review")) {
    return <EmptyState icon={CreditCard} title="Payment settings are restricted" description="You do not have permission to manage application payment instructions." />;
  }

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader title="Application payments" description="Manage the verified instructions applicants receive before uploading proof of payment." />
      <ApplicationPaymentSettingsForm />
    </section>
  );
}
