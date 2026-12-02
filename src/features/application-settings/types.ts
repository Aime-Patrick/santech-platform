export type ApplicationPaymentMethod = { name: string; instructions: string };
export type ApplicationPaymentSettings = { instructions: string; paymentMethods: ApplicationPaymentMethod[] };
export type ApplicationPaymentSettingsResponse = { data: ApplicationPaymentSettings };
