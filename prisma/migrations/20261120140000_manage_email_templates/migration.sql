CREATE TABLE "EmailTemplate" (
  "event" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "html" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("event")
);

INSERT INTO "Permission" ("id", "key", "name", "description", "group", "createdAt")
VALUES ('email-templates-manage', 'email_templates.manage', 'Manage email templates', 'Create and edit action-triggered email templates.', 'Email', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "group" = EXCLUDED."group";

INSERT INTO "RolePermission" ("roleId", "permissionId", "assignedAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "Role" AS role
CROSS JOIN "Permission" AS permission
WHERE role."key" = 'administrator'
  AND permission."key" = 'email_templates.manage'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
