export interface AvailabilitySlot {
  start: string; // "08:00"
  end: string;   // "12:00"
}

export interface CalendarAvailability {
  calendarId: string;
  name: string;
  schedule: {
    [day: string]: AvailabilitySlot[]; // "monday", "tuesday", etc.
  };
}

export interface AppSettings {
  // Agendamento
  appointmentDurationMinutes: number;
  calendars: CalendarAvailability[];
  reminderCadenceHours: number[];

  // Pagamentos
  paymentAmount: number;
  asaasEnvironment: "sandbox" | "production";

  // Atendimento
  alertConversationIds: string[];
  typingSpeedWpm: number;
  maxFollowups: number;
  followupDelayHours: number;
  followupCheckIntervalMinutes: number;

  // IA
  mainModel: string;
  auxiliaryModel: string;
  memoryContextWindow: number;
  systemPrompt: string;
  audioResponseEnabled: boolean;
  elevenLabsVoiceId: string;
}

export interface CredentialConfig {
  openai?: { apiKey: string };
  google?: { clientId: string; clientSecret: string; refreshToken: string };
  asaas?: { apiKey: string };
  elevenlabs?: { apiKey: string };
  twilio?: { accountSid: string; authToken: string };
  retell?: { apiKey: string };
  stripe?: { apiKey: string };
  mercadoPago?: { accessToken: string };
}

export const DEFAULT_SETTINGS: AppSettings = {
  appointmentDurationMinutes: 30,
  calendars: [],
  reminderCadenceHours: [24, 1],
  paymentAmount: 500,
  asaasEnvironment: "sandbox",
  alertConversationIds: [],
  typingSpeedWpm: 150,
  maxFollowups: 3,
  followupDelayHours: 24,
  followupCheckIntervalMinutes: 5,
  mainModel: "gpt-4.1",
  auxiliaryModel: "gpt-4.1-mini",
  memoryContextWindow: 50,
  systemPrompt: "",
  audioResponseEnabled: false,
  elevenLabsVoiceId: "",
};
