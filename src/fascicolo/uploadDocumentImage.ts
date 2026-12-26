import { regloApi } from '../services/regloApi';
import { imageTypeOf } from '../utils/jpegImage';

/**
 * REG-849/854 — carica una foto del documento direttamente su R2 con l'URL
 * firmato del server (niente passaggio da Vercel) e restituisce la chiave da
 * collegare al documento (`PUT /api/students/me/documents/<voce>`).
 */
export async function uploadDocumentImage(uri: string, contentType = imageTypeOf(uri)): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const ticket = await regloApi.createMyDocumentUpload(contentType, blob.size);
  const put = await fetch(ticket.uploadUrl, { method: ticket.method, headers: ticket.headers, body: blob });
  if (!put.ok) throw new Error('Non siamo riusciti a caricare la foto. Riprova.');
  return ticket.key;
}
