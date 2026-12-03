import type { OperatorUpdate } from "./chat-ports.js";
import type { SupportChat } from "./chat-use-cases.js";

const CLOSE_COMMAND = /^\/close(@\w+)?$/i;

export function createOperatorUpdates(chat: Pick<SupportChat, "operatorReplied" | "operatorClosed">, chatId: number) {
  return async (update: OperatorUpdate): Promise<void> => {
    const message = update.message;
    if (!message || message.chatId !== chatId || message.threadId === null || message.fromBot) return;
    const text = message.text?.trim();
    if (!text) return;
    if (CLOSE_COMMAND.test(text)) {
      await chat.operatorClosed(message.threadId);
      return;
    }
    if (text.startsWith("/")) return;
    await chat.operatorReplied({ threadId: message.threadId, telegramMessageId: message.messageId, text });
  };
}
