import { beforeEach, expect, it } from "vitest";
import { notify, useMessages } from "./messages";

beforeEach(() => useMessages.setState({ messages: [] }));
it("replaces duplicate notifications and keeps the latest three", () => {
  notify.error("Cannot connect");
  notify.error("Cannot connect");
  expect(useMessages.getState().messages).toHaveLength(1);
  notify.info("Code requested");
  notify.success("Password reset");
  notify.error("Try again");
  expect(useMessages.getState().messages.map((message) => message.text)).toEqual([
    "Code requested",
    "Password reset",
    "Try again",
  ]);
});
it("dismisses only the selected notification", () => {
  notify.error("Cannot connect");
  notify.success("Saved");
  const id = useMessages.getState().messages[0]!.id;
  useMessages.getState().dismiss(id);
  expect(useMessages.getState().messages.map((message) => message.text)).toEqual(["Saved"]);
});
