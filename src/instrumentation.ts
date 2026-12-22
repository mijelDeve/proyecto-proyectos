// Arranque del servidor de Next.js: inicia la sincronización periódica con Mis Tareas.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { iniciarSincronizacionPeriodica } = await import('./composicion/sincronizacion');
  iniciarSincronizacionPeriodica();
}
