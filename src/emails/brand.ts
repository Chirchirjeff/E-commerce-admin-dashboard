/**
 * Quzaurban brand tokens — single source of truth for all email templates.
 * Update these values here to propagate changes across every template.
 */

export const brand = {
  name: 'Quzaurban',
  tagline: 'Your Marketplace, Simplified',
  /** Primary brand colour (Quzaurban purple, matching the apps) */
  primary: '#6535cc',
  /** Lighter variant for hover states, accents */
  primaryLight: '#ab8ffb',
  /** Dark background for the header band */
  headerBg: '#1a1033',
  /** Foreground text on dark header */
  headerFg: '#f8fafc',
  /** Body background */
  bodyBg: '#f1f5f9',
  /** Card / section background */
  cardBg: '#ffffff',
  /** Primary body text */
  textPrimary: '#1e293b',
  /** Secondary / muted text */
  textMuted: '#64748b',
  /** Divider / border colour */
  border: '#e2e8f0',
  /** Success green (used for confirmed / delivered) */
  success: '#16a34a',
  /** Warning amber (used for pending states) */
  warning: '#d97706',
  /** Danger red (used for rejection, cancellation) */
  danger: '#dc2626',
  /** Info blue (used for informational notices) */
  info: '#2563eb',
  /** Footer text */
  footerText: '#94a3b8',
  /** Dispatch address — must be verified in Resend before production use */
  fromAddress:
    process.env.RESEND_FROM_ADDRESS ?? 'Quzaurban <support@quzaurban.com>',
  /** Public URL of the storefront (used for links inside emails) */
  storefrontUrl: process.env.NEXT_PUBLIC_STOREFRONT_URL ?? 'https://quzaurban.com',
  /** Public URL of the admin dashboard */
  adminUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'https://admin.quzaurban.com',
  /**
   * Logo URL used inside email templates.
   * Falls back to the light-mode master PNG served from the admin's /public
   * folder so the logo renders immediately in email clients that block SVGs.
   * Override via NEXT_PUBLIC_LOGO_URL to point at a CDN in production.
   */
  logoUrl:
    process.env.NEXT_PUBLIC_LOGO_URL ??
    `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://admin.quzaurban.com'}/brand/QU_logo_light_mode_black_wheels_master.png`,
  /** Dark-mode variant — used when the email client supports prefers-color-scheme */
  logoDarkUrl:
    process.env.NEXT_PUBLIC_LOGO_DARK_URL ??
    `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://admin.quzaurban.com'}/brand/QU_logo_dark_mode_white_wheels_master.png`,
  /** Social / support */
  supportEmail: process.env.SUPPORT_EMAIL ?? 'support@quzaurban.com',
  twitterUrl: 'https://twitter.com/quzaurban',
  address: '123 Commerce Street, Nairobi, Kenya',
};

export type Brand = typeof brand;
