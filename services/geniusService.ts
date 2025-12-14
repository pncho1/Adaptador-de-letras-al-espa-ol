import { SearchResult } from "../types";

const PROXY_URL = "https://corsproxy.io/?";
const GENIUS_API_BASE = "https://api.genius.com";

// Helper to fetch via proxy
const fetchViaProxy = async (url: string, headers: HeadersInit = {}) => {
  const targetUrl = encodeURIComponent(url);
  const response = await fetch(`${PROXY_URL}${targetUrl}`, {
    headers: headers
  });
  if (!response.ok) {
    throw new Error(`Error network status: ${response.status}`);
  }
  return response;
};

export const searchGenius = async (query: string, accessToken: string): Promise<SearchResult[]> => {
  if (!query) return [];
  
  try {
    const searchUrl = `${GENIUS_API_BASE}/search?q=${encodeURIComponent(query)}`;
    
    // Note: When using corsproxy.io, sometimes passing Authorization headers for the target API 
    // needs to be handled carefully. Usually, it just forwards them.
    const response = await fetch(`${PROXY_URL}${encodeURIComponent(searchUrl)}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      if (response.status === 401) throw new Error("Token de Genius inválido o expirado.");
      throw new Error("Error conectando con Genius API.");
    }

    const data = await response.json();
    
    if (!data.response || !data.response.hits) return [];

    return data.response.hits.map((hit: any) => ({
      id: hit.result.id,
      title: hit.result.title,
      artist: hit.result.primary_artist.name,
      album: hit.result.header_image_thumbnail_url, // Using this for display image
      imageUrl: hit.result.song_art_image_thumbnail_url,
      url: hit.result.url
    }));

  } catch (error: any) {
    console.error("Genius Search Error:", error);
    throw new Error(error.message || "Fallo en la búsqueda de Genius.");
  }
};

export const scrapeGeniusLyrics = async (url: string): Promise<string | null> => {
  try {
    // Fetch the HTML content of the Genius song page via proxy
    const response = await fetch(`${PROXY_URL}${encodeURIComponent(url)}`);
    const htmlText = await response.text();

    // Parse HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, 'text/html');

    // Genius lyrics are usually in containers with data-lyrics-container="true"
    const lyricsContainers = doc.querySelectorAll('[data-lyrics-container="true"]');
    
    if (!lyricsContainers || lyricsContainers.length === 0) {
      // Fallback for older Genius pages (sometimes just .lyrics class)
      const oldLyricsDiv = doc.querySelector('.lyrics');
      if (oldLyricsDiv) {
         return cleanGeniusText(oldLyricsDiv);
      }
      return null;
    }

    let fullLyrics = "";
    lyricsContainers.forEach(container => {
      fullLyrics += cleanGeniusText(container) + "\n\n";
    });

    return fullLyrics.trim();

  } catch (error) {
    console.error("Genius Scraping Error:", error);
    return null;
  }
};

// Helper to clean Genius HTML structure to plain text
const cleanGeniusText = (element: Element): string => {
  // Replace <br> with newlines
  const breaks = element.querySelectorAll('br');
  breaks.forEach(br => br.replaceWith('\n'));

  // Logic: Get text content. 
  // Genius puts a lot of spans. innerText is usually safest but we are in a parsed DOM node.
  // We need to preserve newlines.
  
  // A safer way is to clone and strip tags
  const clone = element.cloneNode(true) as Element;
  
  // Remove scripts or styles if any (Genius usually doesn't put them inside lyrics container, but safe to check)
  const scripts = clone.querySelectorAll('script, style');
  scripts.forEach(s => s.remove());

  // Convert to text
  let text = clone.textContent || "";
  
  // Fix multiple newlines
  return text.replace(/\n\s*\n/g, '\n').trim();
};