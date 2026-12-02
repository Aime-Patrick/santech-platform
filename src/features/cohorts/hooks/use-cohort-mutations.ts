"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
async function post(url:string,input:Record<string,unknown>){const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});const body=await response.json().catch(()=>null);if(!response.ok)throw new Error(body?.error??"Unable to save cohort data.");return body;}
async function getProgramCohorts(programId: string) {
  const response = await fetch(`/api/admin/catalog/${programId}/cohorts`);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? "Unable to load program cohorts.");
  return body as { data: ProgramCohort[] };
}
export type ProgramCohort = {
  id: string;
  name: string;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  _count: { members: number; attendance: number };
};
export function useProgramCohorts(programId: string) {
  return useQuery({ queryKey: ["program-cohorts", programId], queryFn: () => getProgramCohorts(programId), enabled: Boolean(programId) });
}
export function useCreateProgramCohort(programId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => post(`/api/admin/catalog/${programId}/cohorts`, input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["program-cohorts", programId] });
      void client.invalidateQueries({ queryKey: ["instructor-cohorts"] });
    },
  });
}
export function useMarkAttendance(cohortId:string){const c=useQueryClient();return useMutation({mutationFn:(input:Record<string,unknown>)=>post(`/api/admin/cohorts/${cohortId}/attendance`,input),onSuccess:()=>c.invalidateQueries({queryKey:["cohort",cohortId]})});}
export function useSaveGrade(cohortId:string){const c=useQueryClient();return useMutation({mutationFn:(input:Record<string,unknown>)=>post(`/api/admin/cohorts/${cohortId}/grades`,input),onSuccess:()=>c.invalidateQueries({queryKey:["cohort",cohortId]})});}
