import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setApplicationFee } from "../api/set-application-fee";
import { applicationKeys } from "../queryKeys";

export function useSetApplicationFee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setApplicationFee,
    onSuccess: (_, applicationId) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviewList() });
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(applicationId) });
    },
  });
}
