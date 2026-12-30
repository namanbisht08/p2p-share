// The backup relay (Cloudflare TURN): its address, and taking credentials back.
export const TURN_API = "https://rtc.live.cloudflare.com/v1/turn/keys/";
export const STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
