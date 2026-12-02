"use client";

import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAcceptInvitation, useInvitation } from "@/features/auth";

export function AcceptInviteForm({ token }: { token: string }) {
  const router = useRouter();
  const invitationQuery = useInvitation(token);
  const acceptMutation = useAcceptInvitation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const details = invitationQuery.data;
  const submitting = acceptMutation.isPending;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!details) return;
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setError("");
    acceptMutation.mutate(
      { token, firstName: details.firstName, lastName: details.lastName, password },
      { onSuccess: () => router.replace("/dashboard"), onError: (caught) => setError(caught.message) },
    );
  }

  return (
    <main className="min-h-screen bg-muted/30 px-4 py-6 sm:px-6">
      <div className="mx-auto flex min-h-[calc(100svh-3rem)] w-full items-center justify-center">
        <Card size="sm" className="w-full max-w-sm">
          <CardHeader className="items-center text-center">
            <Image src="/santech.png" alt="SAN TECH" width={96} height={80} className="h-16 w-auto object-contain" priority />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Complete account setup</h1>
            <CardDescription>Application received. Set a password to continue.</CardDescription>
          </CardHeader>

          {invitationQuery.isLoading ? (
            <CardContent className="flex flex-col gap-3" role="status" aria-label="Loading invitation details">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-9 w-full" />
            </CardContent>
          ) : details ? (
            <CardContent>
              <form onSubmit={onSubmit} className="flex flex-col gap-4">
                <p className="truncate text-sm text-muted-foreground" title={details.email}>
                  Account for <span className="font-medium text-foreground">{details.email}</span>
                </p>

                <div className="grid gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="accept-password">Password</Label>
                    <div className="relative">
                      <Input
                        id="accept-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-2 flex items-center text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="accept-confirm-password">Confirm password</Label>
                    <Input
                      id="accept-confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      required
                    />
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">Use at least 8 characters.</p>
                {error ? (
                  <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? "Creating account..." : "Create account"}
                </Button>
              </form>
            </CardContent>
          ) : (
            <CardContent className="flex flex-col gap-3">
              <p role="alert" className="text-sm text-destructive">
                {invitationQuery.error?.message || "This invitation is invalid or has expired."}
              </p>
              <Button type="button" variant="outline" onClick={() => invitationQuery.refetch()} disabled={invitationQuery.isFetching}>
                {invitationQuery.isFetching ? "Checking invitation..." : "Retry"}
              </Button>
            </CardContent>
          )}
        </Card>
      </div>
    </main>
  );
}
