/** Longest message a student can send Bro, in characters: room for a few pages of pasted notes. Checked in the inputs and by the server. */
export const BRO_MAX_MESSAGE = 8000;

export const isBroMessageTooLong = (text: string) => text.trim().length > BRO_MAX_MESSAGE;
