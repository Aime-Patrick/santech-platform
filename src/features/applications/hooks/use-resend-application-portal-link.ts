import { useMutation, useQueryClient } from "@tanstack/react-query";
import { resendApplicationPortalLink } from "../api/resend-application-portal-link";
import { applicationKeys } from "../queryKeys";

export function useResendApplicationPortalLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: resendApplicationPortalLink,
    onSuccess: (_, applicationId) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviewList() });
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(applicationId) });
    },
  });
}
