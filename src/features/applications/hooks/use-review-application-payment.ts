import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reviewApplicationPayment, type ApplicationPaymentReviewInput } from "../api/review-application-payment";
import { applicationKeys } from "../queryKeys";

export function useReviewApplicationPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reviewApplicationPayment,
    onSuccess: (_, input: ApplicationPaymentReviewInput) => {
      queryClient.invalidateQueries({ queryKey: applicationKeys.reviewList() });
      queryClient.invalidateQueries({ queryKey: applicationKeys.detail(input.applicationId) });
    },
  });
}
