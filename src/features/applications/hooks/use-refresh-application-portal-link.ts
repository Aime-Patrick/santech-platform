import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshApplicationPortalLink } from "../api/refresh-application-portal-link";
import { applicationKeys } from "../queryKeys";

export function useRefreshApplicationPortalLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: refreshApplicationPortalLink,
    onSuccess: (_, applicationId) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviewList() });
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(applicationId) });
    },
  });
}
