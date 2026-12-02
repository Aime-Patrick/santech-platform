import { prisma } from "@/lib/db/prisma";

type ApplicationNotificationInput = {
  applicationId: string;
  applicantName: string;
  detail: string;
  title?: string;
  message?: string;
  type?: string;
};

export async function notifyApplicationReviewers({
  applicationId,
  applicantName,
  detail,
  title = "New application submitted",
  message = `${applicantName} submitted an application for ${detail}.`,
  type = "APPLICATION_SUBMITTED",
}: ApplicationNotificationInput) {
  try {
    const reviewers = await prisma.user.findMany({
      where: {
        status: "ACTIVE",
        roles: {
          some: {
            role: {
              isActive: true,
              permissions: {
                some: { permission: { key: "applications.review" } },
              },
            },
          },
        },
      },
      select: { id: true },
    });

    if (!reviewers.length) return;

    await prisma.notification.createMany({
      data: reviewers.map(({ id }) => ({
        userId: id,
        title,
        message,
        type,
        resourceType: "APPLICATION",
        resourceId: applicationId,
      })),
    });
  } catch (error) {
    // A notification failure must not undo or hide a successfully submitted application.
    console.error("[notifications] Could not notify application reviewers:", error);
  }
}
