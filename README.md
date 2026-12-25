# Calendario Subs

App web móvil / PWA para llevar el control visual de tus suscripciones con un calendario físico de anillas, sincronización automática en la nube y widget nativo de iOS mediante **Scriptable**.

🌐 **Demo en producción:** https://calendariosubs.vercel.app

## Características

- **Calendario físico con anillas metálicas**: navegación por meses, indicador de hoy, checks verdes (`✓`) en cobros pagados y **mazo apilado en abanico** cuando varias suscripciones renuevan el mismo día.
- **Popover conectado a la fecha**: al pulsar un día con renovaciones se abre una tarjeta flotante unida orgánicamente al círculo del día para ver el desglose, marcar como pagada o añadir otra suscripción ese mismo día.
- **Gestión completa**: 18+ servicios populares con iconos vectoriales, iconos personalizados con selector visual de color y **32 emojis**, ciclos mensual / anual / trimestral / semanal, pausa de suscripciones y resumen financiero por categoría.
- **Sincronización en la nube** (`/api/sync` + Vercel Blob privado): mantiene sincronizados Mac, iPhone y el widget de Scriptable mediante enlace mágico (`#sync=...`) o código privado.
- **Widget iOS para Scriptable**: generador integrado en la app con vista previa en vivo (Grande 4×4, Mediano 4×2, Pequeño 2×2; tema Claro / Oscuro / Automático) y actualización automática con caché offline. El script se pega una sola vez: descarga `/widget.js` (generado desde `src/utils/scriptableGenerator.ts`) en cada refresco.
- **Multiidioma y multimoneda**: Español / English y EUR (€), USD ($), GBP (£), MXN ($).

## Desarrollo local

```bash
npm install
npm run dev
```

## Despliegue en Vercel

1. Conecta este repositorio a un proyecto de Vercel (framework `Vite`).
2. Crea y conecta un **Vercel Blob Store** privado (`BLOB_READ_WRITE_TOKEN` se configura automáticamente).
3. Despliega en producción (`npm run build`).
