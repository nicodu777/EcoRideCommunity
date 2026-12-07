/** Création de l'appli Express, sans lancer le serveur (les tests l'utilisent directement). */
import express, { type Express } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import type { Container } from "./container";
import { createApiRouter } from "./routes";
import { errorHandler } from "./middlewares/errorHandler";

export function createApp(container: Container, options: { production: boolean }): Express {
  const app = express();
  app.disable("x-powered-by"); // ne pas afficher qu'on utilise Express
  app.set("trust proxy", 1);   // derrière le proxy de Render, pour avoir la vraie IP (rate limit)

  /**
   * helmet : en-têtes de sécurité. La CSP n'autorise que nos scripts et ceux de Google (Firebase).
   * Désactivée en dev parce que Vite injecte des scripts inline.
   */
  app.use(helmet({
    contentSecurityPolicy: options.production ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://apis.google.com"],
        connectSrc: ["'self'", "https://*.googleapis.com", "https://*.firebaseio.com", "https://*.firebaseapp.com"],
        frameSrc: ["https://*.firebaseapp.com"],
        imgSrc: ["'self'", "data:", "https:"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
      },
    } : false,
  }));

  app.use(express.json({ limit: "100kb" })); // refuse les corps de requête trop gros

  // Limite de 1000 requêtes / 15 min par IP sur l'API (la messagerie relit toutes les 3 s).
  // La connexion employé a sa propre limite : 10 essais / 15 min.
  app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: "draft-7", legacyHeaders: false }));

  app.use("/api", createApiRouter(container));
  app.use(errorHandler);
  return app;
}
