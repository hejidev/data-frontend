export type SiteSettings = {
  siteName: string;
  supportEmail: string;
  supportPhone: string;
  supportWhatsapp: string;
  legalName: string;
  address: string;
  rcNumber: string;
  maintenanceMode: boolean;
  referralEnabled: boolean;
  referralRewardNaira: number;
  announcementEnabled: boolean;
  announcementText: string;
  announcementTone: 'info' | 'warning' | 'success';
  announcementLink: string;
};

/** Used only until the API answers (or if it is down). The real values come from the admin panel. */
export const DEFAULT_SITE: SiteSettings = {
  siteName: 'NetLink',
  supportEmail: '',
  supportPhone: '',
  supportWhatsapp: '',
  legalName: '',
  address: '',
  rcNumber: '',
  maintenanceMode: false,
  referralEnabled: false,
  referralRewardNaira: 100,
  announcementEnabled: false,
  announcementText: '',
  announcementTone: 'info',
  announcementLink: '',
};