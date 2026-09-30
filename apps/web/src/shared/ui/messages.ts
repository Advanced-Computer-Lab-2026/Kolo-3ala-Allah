import { create } from "zustand";

export type MessageKind = "error" | "success" | "info";
export type Message = { id: number; kind: MessageKind; text: string };
let nextId = 0;

export const useMessages = create<{
  messages: Message[];
  show: (kind: MessageKind, text: string) => void;
  dismiss: (id: number) => void;
}>((set) => ({
  messages: [],
  show: (kind, text) =>
    set((state) => ({
      messages: [
        ...state.messages.filter((message) => message.text !== text),
        { id: ++nextId, kind, text },
      ].slice(-3),
    })),
  dismiss: (id) =>
    set((state) => ({ messages: state.messages.filter((message) => message.id !== id) })),
}));

export const notify = {
  error: (text: string) => useMessages.getState().show("error", text),
  success: (text: string) => useMessages.getState().show("success", text),
  info: (text: string) => useMessages.getState().show("info", text),
};
