/** Turn a local File into a durable Storage (or optimized data) URL. */
export async function uploadFundo4k(file: File): Promise<{
  url: string;
  background_type: "video" | "photo";
  background_theme: string;
}> {
  const form = new FormData();
  form.set("background", file);
  const res = await fetch("/api/loja/fundo", { method: "POST", body: form });
  const data = (await res.json().catch(() => ({}))) as {
    url?: string;
    background_type?: string;
    background_theme?: string;
    error?: string;
  };
  if (!res.ok || !data.url || data.url.startsWith("blob:")) {
    throw new Error(data.error || "Não foi possível guardar o fundo 4K.");
  }
  const motion = data.background_type === "video";
  return {
    url: data.url,
    background_type: motion ? "video" : "photo",
    background_theme:
      data.background_theme ||
      (motion ? "custom_gif_video" : "custom_upload"),
  };
}
