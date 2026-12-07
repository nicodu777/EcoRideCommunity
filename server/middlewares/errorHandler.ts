/** Gestion des erreurs en un seul endroit (dernier middleware). */
import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  // données invalides (Zod)
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: "Données invalides",
      errors: err.errors.map((e) => ({ field: e.path.join("."), message: e.message })),
    });
  }
  // erreur métier prévue (AppError)
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }
  // JSON mal formé
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ message: "JSON invalide" });
  }
  // erreur imprévue : log côté serveur, message vague pour le client
  console.error("[erreur]", err);
  return res.status(500).json({ message: "Erreur serveur interne" });
}

/** Pour ne pas répéter try/catch dans chaque route async. */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };

/** Lit et valide l'id numérique de l'URL (/api/trips/:id). */
export function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest("Identifiant invalide");
  return id;
}
