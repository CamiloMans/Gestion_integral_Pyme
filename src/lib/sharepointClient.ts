import { msalInstance } from "./msalConfig";

/**
 * Normaliza y valida la URL de SharePoint
 * Asegura que tenga el protocolo https:// correcto
 */
export function normalizeSharePointUrl(url: string): string {
  if (!url) {
    return url;
  }

  // Eliminar espacios en blanco
  url = url.trim();

  // Corregir errores comunes como "ttps://" -> "https://"
  url = url.replace(/^ttps:\/\//, "https://");

  // Corregir casos donde ya se agrego https:// pero la URL tenia ttps://
  url = url.replace(/^https:\/\/ttps:\/\//, "https://");
  url = url.replace(/^http:\/\/ttps:\/\//, "https://");

  // Si la URL no tiene protocolo, agregarlo
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }

  // Forzar HTTPS para SharePoint
  url = url.replace(/^http:\/\//, "https://");

  return url;
}

/**
 * Obtiene la URL de SharePoint normalizada desde variables de entorno.
 */
export function getSharePointSiteUrl(): string {
  let siteUrl = import.meta.env.VITE_SHAREPOINT_SITE_URL || "";
  if (!siteUrl) {
    throw new Error("VITE_SHAREPOINT_SITE_URL no esta configurado");
  }

  siteUrl = normalizeSharePointUrl(siteUrl);

  try {
    const url = new URL(siteUrl);
    if (!url.hostname || url.hostname.includes("ttps") || url.hostname.includes("null")) {
      throw new Error(`URL de SharePoint invalida despues de normalizacion: ${siteUrl}`);
    }
  } catch (error) {
    throw new Error(
      `VITE_SHAREPOINT_SITE_URL no es una URL valida: ${siteUrl}. Error: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  return siteUrl;
}

/**
 * Obtiene token especifico para SharePoint REST API.
 */
export async function getSharePointRestToken(): Promise<string> {
  try {
    const account = msalInstance.getActiveAccount();

    if (!account) {
      throw new Error("No hay cuenta activa. Por favor, inicia sesion.");
    }

    const siteUrl = getSharePointSiteUrl();
    const url = new URL(siteUrl);

    if (!url.origin || url.origin === "null") {
      throw new Error(`No se pudo obtener el origen de la URL de SharePoint: ${siteUrl}`);
    }

    const sharePointScope = `${url.origin}/.default`;

    try {
      const response = await msalInstance.acquireTokenSilent({
        scopes: [sharePointScope],
        account,
      });

      return response.accessToken;
    } catch (error: any) {
      if (error.errorCode === "user_cancelled") {
        throw error;
      }

      const response = await msalInstance.acquireTokenPopup({
        scopes: [sharePointScope],
      });

      return response.accessToken;
    }
  } catch (error: any) {
    console.error("Error al obtener token de SharePoint REST API:", error);
    throw new Error(
      error.message || "Error al obtener token de SharePoint REST API. Por favor, inicia sesion.",
    );
  }
}
