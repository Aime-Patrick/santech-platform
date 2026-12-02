import { ApplicationPortal } from "@/features/application-portal/components/application-portal";

export default async function ApplicationPortalPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/30 px-4 py-8 sm:px-6">
      <div className="flex w-full justify-center">
        <ApplicationPortal token={token} />
      </div>
    </main>
  );
}
