import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'br.com.minhagrana.app',
  appName: 'MinhaGrana',
  webDir: 'dist/minhagrana-web/browser',
  server: {
    // A API do ambiente de teste fala HTTP (10.0.2.2:8089); com o esquema https o WebView
    // bloquearia as chamadas por conteúdo misto. A origem do app passa a ser http://localhost.
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    // As chamadas à API saem pelo cliente HTTP nativo: não sofrem CORS do WebView e o cookie
    // HttpOnly do refresh token fica no armazenamento de cookies privado do app (SameSite do
    // WebView não vale entre http://localhost e 10.0.2.2). Ver README, seção "App Android".
    CapacitorHttp: { enabled: true },
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
