import { PageHeader } from "@/components/shared/page-header";
import { requirePermission } from "@/lib/authorization/permissions";
import { EmailTemplateManager } from "@/features/email-templates/components/email-template-manager";

export const dynamic = "force-dynamic";

export default async function EmailTemplatesPage() {
  await requirePermission("email_templates.manage");

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title="Email templates" description="Edit the messages sent by platform actions." />
      <EmailTemplateManager />
    </section>
  );
}
