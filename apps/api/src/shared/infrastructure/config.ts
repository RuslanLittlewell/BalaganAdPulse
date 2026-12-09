export interface MailConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
}

export interface TelegramBotConfig {
  botToken: string;
  groqApiKey: string;
  groqBaseUrl: string;
  transcriptionModel: string;
  taskModel: string;
}

export interface SupportChatConfig {
  botToken: string;
  chatId: number;
}

export interface GoogleAdsConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  apiVersion: string;
}

export interface YandexDirectConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  sandbox: boolean;
}

export interface Config {
  jwtSecret: string;
  documentation: boolean;
  production: boolean;
  appUrl: string | null;
  landingHost: string | null;
  mail: MailConfig | null;
  supportEmail: string | null;
  taskTimeZone: string;
  telegramMediaDirectory: string;
  telegramBot: TelegramBotConfig | null;
  supportChat: SupportChatConfig | null;
  googleAds: GoogleAdsConfig | null;
  yandexDirect: YandexDirectConfig | null;
  googleApiKey: string | null;
  storage: {
    endpoint: string;
    region: string;
    accessKey: string;
    secretKey: string;
    bucket: string;
  };
}

const PLACEHOLDER_JWT_SECRET = "dev-secret-change-me";

const MIN_JWT_SECRET_LENGTH = 32;

const DEVELOPMENT_APP_URL = "http://localhost:5173";

const DEFAULT_LANDING_HOST = "bi.balagan.pro";

const DEFAULT_TASK_TIME_ZONE = "Europe/Minsk";

function taskTimeZone(env: NodeJS.ProcessEnv): string {
  const zone = env.TASK_TIME_ZONE?.trim() || DEFAULT_TASK_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    throw new Error(`TASK_TIME_ZONE must be an IANA time zone, such as ${DEFAULT_TASK_TIME_ZONE}`);
  }
  return zone;
}

const DEFAULT_TRANSCRIPTION_MODEL = "whisper-large-v3-turbo";

const DEFAULT_TASK_MODEL = "openai/gpt-oss-20b";

const DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";

function groqBaseUrl(env: NodeJS.ProcessEnv): string {
  const given = env.GROQ_BASE_URL?.trim().replace(/\/+$/, "");
  if (!given) return DEFAULT_GROQ_BASE_URL;
  let url: URL;
  try {
    url = new URL(given);
  } catch {
    throw new Error("GROQ_BASE_URL must be a URL, such as https://relay.example.com/openai/v1");
  }
  if (url.protocol !== "https:") {
    throw new Error("GROQ_BASE_URL must use https, since the Groq API key travels with every request");
  }
  return given;
}

function telegramBotConfig(env: NodeJS.ProcessEnv): TelegramBotConfig | null {
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const groqApiKey = env.GROQ_API_KEY?.trim();
  if (!botToken || !groqApiKey) return null;
  return {
    botToken,
    groqApiKey,
    groqBaseUrl: groqBaseUrl(env),
    transcriptionModel: env.GROQ_TRANSCRIPTION_MODEL?.trim() || DEFAULT_TRANSCRIPTION_MODEL,
    taskModel: env.GROQ_TASK_MODEL?.trim() || DEFAULT_TASK_MODEL,
  };
}

function supportChatConfig(env: NodeJS.ProcessEnv): SupportChatConfig | null {
  const botToken = env.SUPPORT_BOT_TOKEN?.trim();
  const rawChatId = env.SUPPORT_CHAT_ID?.trim();
  if (!botToken || !rawChatId) return null;
  const chatId = Number(rawChatId);
  if (!Number.isSafeInteger(chatId) || chatId >= 0) {
    throw new Error("SUPPORT_CHAT_ID must be the negative id of a Telegram group, such as -1001234567890");
  }
  return { botToken, chatId };
}

const DEFAULT_GOOGLE_ADS_API_VERSION = "v24";

function googleAdsConfig(env: NodeJS.ProcessEnv, appUrl: string | null): GoogleAdsConfig | null {
  const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = env.GOOGLE_OAUTH_REDIRECT_URI?.trim() || (appUrl ? `${appUrl}/api/integrations/google/callback` : "");
  if (!clientId || !clientSecret || !redirectUri) return null;
  const apiVersion = env.GOOGLE_ADS_API_VERSION?.trim() || DEFAULT_GOOGLE_ADS_API_VERSION;
  if (!/^v\d{1,3}$/.test(apiVersion)) throw new Error("GOOGLE_ADS_API_VERSION must look like v24");
  return { clientId, clientSecret, redirectUri, apiVersion };
}

function yandexDirectConfig(env: NodeJS.ProcessEnv, appUrl: string | null): YandexDirectConfig | null {
  const clientId = env.YANDEX_OAUTH_CLIENT_ID?.trim();
  const clientSecret = env.YANDEX_OAUTH_CLIENT_SECRET?.trim();
  const redirectUri = env.YANDEX_OAUTH_REDIRECT_URI?.trim() || (appUrl ? `${appUrl}/api/integrations/yandex/callback` : "");
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri, sandbox: env.YANDEX_DIRECT_SANDBOX?.trim() === "true" };
}

function mailConfig(env: NodeJS.ProcessEnv): MailConfig | null {
  const user = env.SMTP_USER?.trim();
  const password = env.SMTP_PASSWORD?.trim();
  if (!user || !password) return null;
  const port = Number(env.SMTP_PORT ?? 465);
  if (!Number.isInteger(port) || port <= 0) throw new Error("SMTP_PORT must be a port number");
  return {
    host: env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port,
    user,
    password,
    from: env.MAIL_FROM?.trim() || `Balagan BI <${user}>`,
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function supportEmail(env: NodeJS.ProcessEnv): string | null {
  const email = env.SUPPORT_EMAIL?.trim();
  if (!email) return null;
  if (!EMAIL.test(email)) throw new Error("SUPPORT_EMAIL must be an email address, such as help@example.com");
  return email;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret) throw new Error("JWT_SECRET is required but not set");

  const production = env.NODE_ENV === "production";
  if (production) {
    if (jwtSecret === PLACEHOLDER_JWT_SECRET) {
      throw new Error(
        "JWT_SECRET still holds the placeholder from .env.example; set a real secret before deploying",
      );
    }
    if (jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
      throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`);
    }
  }

  const appUrl = env.APP_URL?.trim().replace(/\/+$/, "") || (production ? null : DEVELOPMENT_APP_URL);

  return {
    jwtSecret,
    documentation: env.API_DOCS === "on" || (!production && env.API_DOCS !== "off"),
    production,
    appUrl,
    landingHost: env.LANDING_HOST === undefined ? DEFAULT_LANDING_HOST : env.LANDING_HOST.trim().toLowerCase() || null,
    mail: mailConfig(env),
    supportEmail: supportEmail(env),
    taskTimeZone: taskTimeZone(env),
    telegramMediaDirectory: env.TELEGRAM_MEDIA_DIR?.trim() || "assets/telegram",
    telegramBot: telegramBotConfig(env),
    supportChat: supportChatConfig(env),
    googleAds: googleAdsConfig(env, appUrl),
    yandexDirect: yandexDirectConfig(env, appUrl),
    googleApiKey: env.GOOGLE_API_KEY?.trim() || null,
    storage: {
      endpoint: env.S3_ENDPOINT ?? "http://localhost:9000",
      region: env.S3_REGION ?? "us-east-1",
      accessKey: env.S3_ACCESS_KEY ?? "adpulse",
      secretKey: env.S3_SECRET_KEY ?? "adpulse-local-secret",
      bucket: env.S3_BUCKET ?? "adpulse-avatars",
    },
  };
}

export const config = loadConfig();
