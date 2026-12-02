import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CsvExportButton({ href, filename, label = "Export CSV" }: { href: string; filename: string; label?: string }) {
  return (
    <Button nativeButton={false} variant="outline" render={<Link href={href} prefetch={false} download={filename} />}>
      <Download aria-hidden="true" /> {label}
    </Button>
  );
}
