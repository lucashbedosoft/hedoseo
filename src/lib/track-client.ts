/** Avisa o servidor de um clique do funil. Não espera resposta e nunca atrapalha o clique. */
export function trackClick(event: "unlock_click" | "checkout_click", meta: Record<string, string> = {}) {
  try {
    const body = JSON.stringify({ event, ...meta });
    if (!navigator.sendBeacon?.("/api/events", body)) {
      void fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // métrica é opcional
  }
}
