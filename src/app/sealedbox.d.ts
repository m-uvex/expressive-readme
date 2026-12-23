declare module "tweetnacl-sealedbox-js" {
  const box: { seal(message: Uint8Array, publicKey: Uint8Array): Uint8Array; open(sealed: Uint8Array, publicKey: Uint8Array, secretKey: Uint8Array): Uint8Array | null };
  export default box;
}
