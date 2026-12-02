export type ApplicationPortalFile = {
  id: string;
  name: string;
  mimeType: string;
  bytes: number;
  category: string;
  uploadedAt: string;
};

export type ApplicationPortalData = {
  id: string;
  applicantName: string;
  email: string;
  courseTitle: string;
  status: string;
  feeAmount: number | null;
  feeCurrency: string;
  paymentStatus: "UNCONFIRMED" | "NOT_REQUIRED" | "DUE" | "PROOF_SUBMITTED" | "VERIFIED" | "REJECTED";
  paymentReviewNote: string | null;
  submittedAt: string;
  files: ApplicationPortalFile[];
  canUploadProof: boolean;
  canCreateAccount: boolean;
  accountCreated: boolean;
  payment: { instructions: string; paymentMethods: Array<{ name: string; instructions: string }> };
};

export type ApplicationPortalResponse = { data: ApplicationPortalData };
