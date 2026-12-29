import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.minhagrana.app',
  appName: 'MinhaGrana',
  webDir: 'dist/minhagrana-web/browser',
  server: {
    // A API do ambiente de teste fala HTTP (10.0.2.2:18089, liberado só no debug via network_security_config); com https o WebView
    // bloquearia as chamadas por conteúdo misto. A origem do app passa a ser http://localhost.
    androidScheme: 'http',
  },
  plugins: {
    // As chamadas à API saem pelo cliente HTTP nativo: não sofrem CORS do WebView e o cookie
    // HttpOnly do refresh token fica no armazenamento de cookies privado do app (SameSite do
    // WebView não vale entre http://localhost e 10.0.2.2). Ver README, seção "App Android".
    CapacitorHttp: { enabled: true },
  },
  ios: {
    contentInset: 'never',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
