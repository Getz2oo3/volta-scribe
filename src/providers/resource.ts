/** Local runtimes share the machine's inference resources. Remote accounts can
 * analyze independently; no credential values are used in this identity. */
export function inferenceResource(headers: Record<string, string | string[] | undefined>) {
  const provider = headers['X-SRP-Provider'] ?? headers['x-srp-provider'] ?? 'lm-studio';
  const field = (name: string) => String(headers[name] ?? headers[name.toLowerCase()] ?? '');
  if (provider === 'lm-studio' || provider === 'ollama') return 'local-inference';
  return `${provider}:${field(provider === 'chatgpt' ? 'X-SRP-Profile' : 'X-SRP-Api-Id')}`;
}
