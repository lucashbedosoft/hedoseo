import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * Proteção contra SSRF: o servidor busca URLs que o usuário digita, então
 * recusamos hosts que resolvem para rede interna (localhost, 10.x, 169.254.x...).
 * Limitação conhecida: não protege contra DNS rebinding entre o lookup e o fetch.
 *
 * As faixas IPv6 que embutem um IPv4 (mapeado ::ffff:, compatível ::, NAT64, 6to4, Teredo) são
 * bloqueadas inteiras: o Node escreve [::ffff:127.0.0.1] como [::ffff:7f00:1], e ler isso como
 * IPv4 com split(".") falhava e deixava passar o loopback.
 */
// Duas listas: o BlockList confere um IPv4 também como ::ffff:a.b.c.d, e a faixa ::ffff:0:0/96 pegaria todo IPv4 público.
const blocked4 = new BlockList();
const blocked6 = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) blocked4.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 96], // :: e ::1, e IPv4 compatível
  ["::ffff:0:0", 96], // IPv4 mapeado
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentação
  ["2002::", 16], // 6to4
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) blocked6.addSubnet(net, bits, "ipv6");

export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return blocked4.check(ip, "ipv4");
  if (kind === 6) return blocked6.check(ip, "ipv6");
  return true;
}

export async function assertPublicHost(url: string): Promise<void> {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error(`Host não permitido: ${host}`);
  }
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) {
    throw new Error(`Host aponta para rede privada: ${host}`);
  }
}
