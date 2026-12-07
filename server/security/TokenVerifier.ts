/**
 * Vérification des tokens Firebase.
 * TokenVerifier est une interface : dans les tests, je passe un faux vérificateur à la place.
 */
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export interface VerifiedIdentity {
  uid: string;
  email: string;
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedIdentity>;
}

/**
 * Version réelle : verifyIdToken vérifie la signature de Google, l'expiration et le projet.
 * checkRevoked (tokens révoqués) a besoin d'un compte de service, donc je ne l'active que
 * si GOOGLE_APPLICATION_CREDENTIALS est défini ou avec l'émulateur. La suspension
 * d'un compte est de toute façon vérifiée en base dans requireAuth.
 */
export class FirebaseTokenVerifier implements TokenVerifier {
  private readonly checkRevoked: boolean;

  constructor(projectId: string) {
    if (getApps().length === 0) {
      initializeApp({ projectId });
    }
    this.checkRevoked = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_AUTH_EMULATOR_HOST);
  }

  async verify(token: string): Promise<VerifiedIdentity> {
    const decoded = await getAuth().verifyIdToken(token, this.checkRevoked);
    if (!decoded.email) throw new Error("Token sans adresse email");
    return { uid: decoded.uid, email: decoded.email };
  }
}
