export interface TmdbFavorite {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  year: string;
  posterUrl: string | null;
  href: string;
}

export interface TmdbFavoritesResult {
  username: string;
  items: TmdbFavorite[];
}

interface TmdbMovieRaw {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
}

interface TmdbTvRaw {
  id: number;
  name: string;
  first_air_date?: string;
  poster_path?: string | null;
}

const TMDB_API = "https://api.themoviedb.org/3";
const POSTER_BASE = "https://image.tmdb.org/t/p/w342";

async function tmdbGet<T>(path: string, token: string, timeoutMs = 5000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${TMDB_API}${path}`, {
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTmdbFavorites(token?: string): Promise<TmdbFavoritesResult | null> {
  if (!token) return null;

  const account = await tmdbGet<{ id: number; username: string }>("/account", token);
  if (!account?.id) return null;

  const [moviesRes, tvRes] = await Promise.all([
    tmdbGet<{ results?: TmdbMovieRaw[] }>(
      `/account/${account.id}/favorite/movies?sort_by=created_at.desc`,
      token
    ),
    tmdbGet<{ results?: TmdbTvRaw[] }>(
      `/account/${account.id}/favorite/tv?sort_by=created_at.desc`,
      token
    ),
  ]);

  const movies: TmdbFavorite[] = (moviesRes?.results ?? []).map((m) => ({
    id: m.id,
    mediaType: "movie",
    title: m.title,
    year: m.release_date?.slice(0, 4) ?? "",
    posterUrl: m.poster_path ? `${POSTER_BASE}${m.poster_path}` : null,
    href: `https://www.themoviedb.org/movie/${m.id}`,
  }));

  const tv: TmdbFavorite[] = (tvRes?.results ?? []).map((t) => ({
    id: t.id,
    mediaType: "tv",
    title: t.name,
    year: t.first_air_date?.slice(0, 4) ?? "",
    posterUrl: t.poster_path ? `${POSTER_BASE}${t.poster_path}` : null,
    href: `https://www.themoviedb.org/tv/${t.id}`,
  }));

  const items = [...tv, ...movies];
  if (items.length === 0) return null;

  return { username: account.username, items };
}
