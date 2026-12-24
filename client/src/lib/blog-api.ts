import type { PostListItem, PublicPost } from "@shared/blog";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status });
  return data as T;
}

export const fetchPosts = (limit = 20) =>
  getJson<{ posts: PostListItem[] }>(`/api/blog/posts?limit=${limit}`).then((d) => d.posts);

export const fetchPost = (slug: string) =>
  getJson<{ post: PublicPost }>(`/api/blog/posts/${encodeURIComponent(slug)}`).then((d) => d.post);

export { getJson };
