import { Linking } from 'react-native';

export const APP_HELP_WHATSAPP_DISPLAY = '03491089456';
export const APP_HELP_WHATSAPP_NUMBER = '923491089456';

export function openWhatsAppSupport(message?: string) {
  const defaultMsg = 'Assalam o Alaikum! I need help or have an issue with the Darzi app.';
  const text = encodeURIComponent(message || defaultMsg);
  void Linking.openURL(`https://wa.me/${APP_HELP_WHATSAPP_NUMBER}?text=${text}`);
}
