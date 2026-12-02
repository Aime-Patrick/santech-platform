import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listEmailTemplates, saveEmailTemplate } from "../api/email-template-api";
import { emailTemplateKeys } from "../query-keys";
import type { EmailTemplateContent, EmailTemplateResponse } from "../types";

export function useEmailTemplates(initialData?: EmailTemplateResponse) {
  return useQuery({
    queryKey: emailTemplateKeys.all,
    queryFn: listEmailTemplates,
    ...(initialData ? { initialData } : {}),
    staleTime: 1000 * 60 * 5,
  });
}

export function useSaveEmailTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (template: EmailTemplateContent) => saveEmailTemplate(template),
    onSuccess: async ({ data }) => {
      queryClient.setQueryData<EmailTemplateResponse>(emailTemplateKeys.all, (current) => current
        ? { ...current, data: current.data.map((template) => template.event === data.event ? { ...template, ...data } : template) }
        : current,
      );
      await queryClient.invalidateQueries({ queryKey: emailTemplateKeys.all });
    },
  });
}
