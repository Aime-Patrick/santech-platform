import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAssetFolder, createWebsiteEntry, deleteAsset, deleteWebsiteEntry, getWebsiteEntry, listAssetFolders, listAssets, listWebsiteEntries, moveAssets, replaceAsset, updateAsset, updateWebsiteEntry, uploadAsset } from "../api/website-content-api";
import { websiteContentKeys } from "../queryKeys";
import type { AssetMoveInput, AssetUpdateInput, WebsiteEntry, WebsiteEntryInput, WebsiteEntryUpdateInput } from "../types";

export function useWebsiteEntries(contentType?: string | null) {
  return useQuery({ queryKey: websiteContentKeys.list(contentType), queryFn: () => listWebsiteEntries(contentType), staleTime: 1000 * 60 * 5 });
}
export function useWebsiteEntry(id: string) {
  return useQuery({ queryKey: websiteContentKeys.detail(id), queryFn: () => getWebsiteEntry(id), enabled: Boolean(id) });
}
export function useCreateWebsiteEntry() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: WebsiteEntryInput) => createWebsiteEntry(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: websiteContentKeys.lists() }) });
}
export function useUpdateWebsiteEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: WebsiteEntryUpdateInput) => updateWebsiteEntry(input),
    onSuccess: async ({ data }) => {
      queryClient.setQueriesData<{ data: WebsiteEntry[] }>({ queryKey: websiteContentKeys.lists() }, (current) =>
        current ? { ...current, data: current.data.map((entry) => entry.id === data.id ? data : entry) } : current,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: websiteContentKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: websiteContentKeys.detail(data.id) }),
      ]);
    },
  });
}
export function useDeleteWebsiteEntry() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: deleteWebsiteEntry, onSuccess: (_, id) => { queryClient.invalidateQueries({ queryKey: websiteContentKeys.lists() }); queryClient.removeQueries({ queryKey: websiteContentKeys.detail(id) }); } });
}
export function useAssets(folder?: string, enabled = true) {
  return useQuery({ queryKey: websiteContentKeys.assets(folder), queryFn: () => listAssets(folder), enabled, staleTime: 1000 * 60 * 30, gcTime: 1000 * 60 * 60 * 2 });
}
export function useInfiniteAssets(folder?: string, enabled = true) {
  return useInfiniteQuery({ queryKey: [...websiteContentKeys.assets(folder), "infinite"], queryFn: ({ pageParam }) => listAssets(folder, pageParam, 15), initialPageParam: 1, getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.nextPage ?? undefined : undefined, enabled, staleTime: 1000 * 60 * 30, gcTime: 1000 * 60 * 60 * 2 });
}
export function useAssetFolders(parent?: string, all = false) {
  return useQuery({ queryKey: websiteContentKeys.folders(parent, all), queryFn: () => listAssetFolders(parent, all), staleTime: 1000 * 60 * 10, gcTime: 1000 * 60 * 60 });
}
export function useCreateAssetFolder() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: createAssetFolder, onSuccess: () => queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "folders"] }) });
}
export function useUploadAsset() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ file, folder, onProgress }: { file: File; folder?: string; onProgress?: Parameters<typeof uploadAsset>[2] }) => uploadAsset(file, folder, onProgress), onSuccess: () => { queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "assets"] }); queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "folders"] }); } });
}
export function useReplaceAsset() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: ({ id, file }: { id: string; file: File }) => replaceAsset(id, file), onSuccess: () => queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "assets"] }) });
}
export function useMoveAssets() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: AssetMoveInput) => moveAssets(input), onSuccess: () => { queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "assets"] }); queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "folders"] }); } });
}
export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (input: AssetUpdateInput) => updateAsset(input), onSuccess: () => queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "assets"] }) });
}
export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: (id: string) => deleteAsset(id), onSuccess: () => queryClient.invalidateQueries({ queryKey: [...websiteContentKeys.all, "assets"] }) });
}
