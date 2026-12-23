import nacl from "tweetnacl";
import sealedbox from "tweetnacl-sealedbox-js";

// A deploy key is made right here in the browser: the public half goes to the repository, the private one into
// an Actions secret, encrypted the way GitHub asks for. Neither is kept anywhere else.

const text = (s: string) => new TextEncoder().encode(s);
const base64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
const bytesOf = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

function join(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const uint = (n: number) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n]);
const block = (x: Uint8Array | string) => {
  const bytes = typeof x === "string" ? text(x) : x;
  return join(uint(bytes.length), bytes);
};

// An Ed25519 pair in the two forms SSH reads.
export function sshKey(comment: string): { publicKey: string; privateKey: string } {
  const pair = nacl.sign.keyPair();
  const pub = join(block("ssh-ed25519"), block(pair.publicKey));
  const check = nacl.randomBytes(4);
  const secret = join(check, check, block("ssh-ed25519"), block(pair.publicKey), block(pair.secretKey), block(comment));
  const pad = Uint8Array.from({ length: (8 - (secret.length % 8)) % 8 }, (_, n) => n + 1);
  const file = join(text("openssh-key-v1\0"), block("none"), block("none"), block(""), uint(1), block(pub), block(join(secret, pad)));
  const lines = base64(file).match(/.{1,70}/g)!.join("\n");
  return {
    publicKey: `ssh-ed25519 ${base64(pub)} ${comment}`,
    privateKey: `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines}\n-----END OPENSSH PRIVATE KEY-----\n`,
  };
}

// A text only the holder of the repository's own key can read, as the secrets API takes it.
export const seal = (value: string, repoKey: string) => base64(sealedbox.seal(text(value), bytesOf(repoKey)));
