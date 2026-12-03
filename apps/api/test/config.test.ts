import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/shared/infrastructure/config.js";

describe("loadConfig", () => {
  it("reads both required variables", () => {
    const config = loadConfig({ JWT_SECRET: "s" });
    expect(config).toMatchObject({ jwtSecret: "s" });
    expect(config.storage.bucket).toBe("adpulse-avatars");
  });

  it("throws when JWT_SECRET is missing", () => {
    expect(() => loadConfig({})).toThrow(/JWT_SECRET/);
  });

  it("treats an empty value as missing", () => {
    expect(() => loadConfig({ JWT_SECRET: "" })).toThrow(/JWT_SECRET/);
  });

  it("accepts the .env.example placeholders outside production", () => {
    expect(() => loadConfig({
      JWT_SECRET: "dev-secret-change-me",
    })).not.toThrow();
  });

  it("rejects the placeholder JWT_SECRET in production", () => {
    expect(() => loadConfig({
      NODE_ENV: "production", JWT_SECRET: "dev-secret-change-me",
    })).toThrow(/JWT_SECRET/);
  });

  it("rejects a short JWT_SECRET in production", () => {
    expect(() => loadConfig({
      NODE_ENV: "production", JWT_SECRET: "a".repeat(31),
    })).toThrow(/at least 32 characters/);
  });

  it("accepts real values in production", () => {
    const config = loadConfig({
      NODE_ENV: "production", JWT_SECRET: "a".repeat(32),
    });
    expect(config).toMatchObject({ jwtSecret: "a".repeat(32) });
  });

  it("reads S3-compatible storage settings", () => {
    const config = loadConfig({
      JWT_SECRET: "s",
      S3_ENDPOINT: "https://storage.example.com",
      S3_REGION: "eu-central-1",
      S3_ACCESS_KEY: "key",
      S3_SECRET_KEY: "secret",
      S3_BUCKET: "avatars",
    });
    expect(config.storage).toEqual({
      endpoint: "https://storage.example.com",
      region: "eu-central-1",
      accessKey: "key",
      secretKey: "secret",
      bucket: "avatars",
    });
  });

  it("leaves mail off until an SMTP account is given", () => {
    expect(loadConfig({ JWT_SECRET: "s", SMTP_USER: "robot@gmail.com" }).mail).toBeNull();
  });

  it("defaults mail to Google's SMTP server over TLS", () => {
    expect(loadConfig({ JWT_SECRET: "s", SMTP_USER: "robot@gmail.com", SMTP_PASSWORD: "app-password" }).mail).toEqual({
      host: "smtp.gmail.com", port: 465, user: "robot@gmail.com", password: "app-password",
      from: "Balagan BI <robot@gmail.com>",
    });
  });

  it("takes another server, port and sender when given", () => {
    expect(loadConfig({
      JWT_SECRET: "s", SMTP_USER: "u", SMTP_PASSWORD: "p",
      SMTP_HOST: "smtp.example.com", SMTP_PORT: "587", MAIL_FROM: "Robot <robot@example.com>",
    }).mail).toMatchObject({ host: "smtp.example.com", port: 587, from: "Robot <robot@example.com>" });
  });

  it("reads the support address, and leaves it unset when empty", () => {
    expect(loadConfig({ JWT_SECRET: "s", SUPPORT_EMAIL: " balagan.ads@gmail.com " }).supportEmail).toBe("balagan.ads@gmail.com");
    expect(loadConfig({ JWT_SECRET: "s", SUPPORT_EMAIL: "" }).supportEmail).toBeNull();
    expect(loadConfig({ JWT_SECRET: "s" }).supportEmail).toBeNull();
  });

  it("refuses a support address that is not an email", () => {
    expect(() => loadConfig({ JWT_SECRET: "s", SUPPORT_EMAIL: "support" })).toThrow(/SUPPORT_EMAIL/);
  });

  it("refuses an SMTP port that is not a number", () => {
    expect(() => loadConfig({ JWT_SECRET: "s", SMTP_USER: "u", SMTP_PASSWORD: "p", SMTP_PORT: "smtp" }))
      .toThrow(/SMTP_PORT/);
  });

  it("builds links on APP_URL, defaulting to the dev server only outside production", () => {
    expect(loadConfig({ JWT_SECRET: "s" }).appUrl).toBe("http://localhost:5173");
    expect(loadConfig({ JWT_SECRET: "s", APP_URL: "https://bi.example.com/" }).appUrl).toBe("https://bi.example.com");
    expect(loadConfig({ NODE_ENV: "production", JWT_SECRET: "a".repeat(32) }).appUrl).toBeNull();
  });

  it("reads task deadlines in Minsk unless told otherwise, and refuses a zone it does not know", () => {
    expect(loadConfig({ JWT_SECRET: "s" }).taskTimeZone).toBe("Europe/Minsk");
    expect(loadConfig({ JWT_SECRET: "s", TASK_TIME_ZONE: "Europe/Warsaw" }).taskTimeZone).toBe("Europe/Warsaw");
    expect(() => loadConfig({ JWT_SECRET: "s", TASK_TIME_ZONE: "Mars/Olympus" })).toThrow(/TASK_TIME_ZONE/);
  });

  it("turns the Telegram bot on only with both a bot token and a Groq key, with default models", () => {
    expect(loadConfig({ JWT_SECRET: "s" }).telegramBot).toBeNull();
    expect(loadConfig({ JWT_SECRET: "s", TELEGRAM_BOT_TOKEN: "123:abc" }).telegramBot).toBeNull();
    expect(loadConfig({ JWT_SECRET: "s", GROQ_API_KEY: "gsk" }).telegramBot).toBeNull();
    expect(loadConfig({ JWT_SECRET: "s", TELEGRAM_BOT_TOKEN: " 123:abc ", GROQ_API_KEY: "gsk" }).telegramBot).toEqual({
      botToken: "123:abc", groqApiKey: "gsk", groqBaseUrl: "https://api.groq.com/openai/v1",
      transcriptionModel: "whisper-large-v3-turbo", taskModel: "openai/gpt-oss-20b",
    });
    expect(loadConfig({
      JWT_SECRET: "s", TELEGRAM_BOT_TOKEN: "123:abc", GROQ_API_KEY: "gsk",
      GROQ_TRANSCRIPTION_MODEL: "whisper-large-v3", GROQ_TASK_MODEL: "openai/gpt-oss-120b",
    }).telegramBot).toMatchObject({ transcriptionModel: "whisper-large-v3", taskModel: "openai/gpt-oss-120b" });
  });

  it("sends Groq requests through a relay over https only", () => {
    const bot = { JWT_SECRET: "s", TELEGRAM_BOT_TOKEN: "123:abc", GROQ_API_KEY: "gsk" };
    expect(loadConfig({ ...bot, GROQ_BASE_URL: "https://relay.example.com/openai/v1/" }).telegramBot?.groqBaseUrl)
      .toBe("https://relay.example.com/openai/v1");
    expect(() => loadConfig({ ...bot, GROQ_BASE_URL: "http://relay.example.com/openai/v1" })).toThrow(/https/);
    expect(() => loadConfig({ ...bot, GROQ_BASE_URL: "relay" })).toThrow(/GROQ_BASE_URL must be a URL/);
  });

  describe("the support chat", () => {
    it("needs both the bot token and the group id", () => {
      expect(loadConfig({ JWT_SECRET: "s", SUPPORT_BOT_TOKEN: "t", SUPPORT_CHAT_ID: "-1006001428866" }).supportChat)
        .toEqual({ botToken: "t", chatId: -1006001428866 });
      expect(loadConfig({ JWT_SECRET: "s", SUPPORT_BOT_TOKEN: "t" }).supportChat).toBeNull();
      expect(loadConfig({ JWT_SECRET: "s", SUPPORT_CHAT_ID: "-1006001428866" }).supportChat).toBeNull();
      expect(loadConfig({ JWT_SECRET: "s" }).supportChat).toBeNull();
    });

    it("rejects a group id that is not a negative integer", () => {
      for (const chatId of ["abc", "12345", "-1.5"]) {
        expect(() => loadConfig({ JWT_SECRET: "s", SUPPORT_BOT_TOKEN: "t", SUPPORT_CHAT_ID: chatId })).toThrow(/SUPPORT_CHAT_ID/);
      }
    });
  });

  describe("Google Ads", () => {
    const google = {
      JWT_SECRET: "s", APP_URL: "https://app.example.com/",
      GOOGLE_OAUTH_CLIENT_ID: "id", GOOGLE_OAUTH_CLIENT_SECRET: "secret",
    };

    it("is off until the client and its secret are both given", () => {
      expect(loadConfig({ JWT_SECRET: "s" }).googleAds).toBeNull();
      for (const missing of ["GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"]) {
        expect(loadConfig({ ...google, [missing]: "" }).googleAds).toBeNull();
      }
    });

    it("sends Google back to the API on the application's own address, on a current API version", () => {
      expect(loadConfig(google).googleAds).toEqual({
        clientId: "id", clientSecret: "secret",
        redirectUri: "https://app.example.com/api/integrations/google/callback", apiVersion: "v24",
      });
    });

    it("needs no developer token, since Google retired them, and ignores one left behind", () => {
      expect(loadConfig({ ...google, GOOGLE_ADS_DEVELOPER_TOKEN: "old-token" }).googleAds).not.toHaveProperty("developerToken");
    });

    it("lets the redirect address and the API version be set", () => {
      expect(loadConfig({
        ...google, GOOGLE_OAUTH_REDIRECT_URI: "https://api.example.com/cb", GOOGLE_ADS_API_VERSION: "v26",
      }).googleAds).toMatchObject({ redirectUri: "https://api.example.com/cb", apiVersion: "v26" });
    });

    it("refuses an API version that is not one", () => {
      expect(() => loadConfig({ ...google, GOOGLE_ADS_API_VERSION: "../x" })).toThrow(/GOOGLE_ADS_API_VERSION/);
    });

    it("is off in production without an application address to return to", () => {
      expect(loadConfig({ ...google, APP_URL: "", NODE_ENV: "production", JWT_SECRET: "x".repeat(40) }).googleAds).toBeNull();
    });
  });

  describe("the landing host", () => {
    it("is bi.balagan.pro unless set", () => {
      expect(loadConfig({ JWT_SECRET: "s" }).landingHost).toBe("bi.balagan.pro");
    });

    it("can be moved, and is read in lower case", () => {
      expect(loadConfig({ JWT_SECRET: "s", LANDING_HOST: " About.Example.com " }).landingHost).toBe("about.example.com");
    });

    it("can be switched off by leaving it empty", () => {
      expect(loadConfig({ JWT_SECRET: "s", LANDING_HOST: "" }).landingHost).toBeNull();
    });
  });

  it("withdraws the API documentation in production unless asked for", () => {
    const secret = "a".repeat(40);
    expect(loadConfig({ JWT_SECRET: secret }).documentation).toBe(true);
    expect(loadConfig({ JWT_SECRET: secret, API_DOCS: "off" }).documentation).toBe(false);
    expect(loadConfig({ JWT_SECRET: secret, NODE_ENV: "production", APP_URL: "https://app.example" }).documentation).toBe(false);
    expect(loadConfig({ JWT_SECRET: secret, NODE_ENV: "production", APP_URL: "https://app.example", API_DOCS: "on" }).documentation).toBe(true);
  });
});
