import { fileURLToPath } from 'node:url'
import { loadEnv, type Plugin } from 'vite'

const cuentas = new Map([
  ['cliente', 'cliente@demo.local'],
  ['supervisor', 'supervisor@demo.local'],
  ['funcionario', 'funcionario@demo.local'],
  ['administrador', 'admin@demo.local'],
])

export function accesoDemo(): Plugin {
  return {
    name: 'acceso-demo-local',
    apply: 'serve',
    configureServer(server) {
      const entorno = { ...process.env, ...server.config.env }
      if (
        entorno.VITE_PERFILES_DEMO !== 'true' ||
        server.config.server.host !== '127.0.0.1'
      )
        return

      const carpetaBackend = fileURLToPath(
        new URL('../backend/', import.meta.url),
      )
      const { SI1_CLAVE_DEMO: clave } = loadEnv(
        'argos-acceso-demo',
        carpetaBackend,
        'SI1_',
      )
      const api = new URL(
        entorno.VITE_API_URL?.trim() || '/api/v1',
        'http://127.0.0.1:8000',
      )
      if (!['127.0.0.1', 'localhost'].includes(api.hostname)) return

      server.middlewares.use('/_demo/acceso', async (req, res) => {
        const host = req.headers.host ?? ''
        const origen = `http://${host}`
        res.setHeader('Cache-Control', 'no-store')
        if (
          req.method !== 'POST' ||
          req.socket.remoteAddress !== '127.0.0.1' ||
          !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
          req.headers.origin !== origen
        ) {
          res.statusCode = 403
          res.end()
          return
        }

        const correo = cuentas.get(req.url?.slice(1) ?? '')
        if (!correo || !clave) {
          res.statusCode = correo ? 503 : 404
          res.end()
          return
        }

        try {
          const respuesta = await fetch(
            `${api.href.replace(/\/$/, '')}/auth/login`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ correo, contrasena: clave }),
              redirect: 'error',
              signal: AbortSignal.timeout(8000),
            },
          )
          res.statusCode = respuesta.status
          if (!respuesta.ok) {
            res.end()
            return
          }
          res.setHeader('Content-Type', 'application/json')
          res.end(await respuesta.text())
        } catch {
          res.statusCode = 502
          res.end()
        }
      })
    },
  }
}
