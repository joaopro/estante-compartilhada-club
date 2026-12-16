/** Cuts a square 640px JPEG out of a picture, zoomed and shifted as the person framed it. Browser only. */
export async function cropSquareImage(file: File, zoom: number, offsetX: number, offsetY: number, name = "avatar.jpg") {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Não foi possível abrir esta imagem."));
    });
    const size = 640;
    const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight) * zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const x = (size - width) / 2 + (offsetX / 100) * (width - size) / 2;
    const y = (size - height) / 2 + (offsetY / 100) * (height - size) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a imagem.");
    context.drawImage(image, x, y, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Falha ao preparar a imagem.")), "image/jpeg", 0.9)
    );
    return new File([blob], name, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Saves the picture as the person's profile photo and returns its long-lived link (storage is private). */
export async function saveAvatar(userId: string, file: File): Promise<string> {
  const { supabase } = await import("@/integrations/supabase/client");
  const path = `${userId}/avatar.jpg`;
  const { error: uploadError } = await supabase.storage.from("avatars")
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
  if (uploadError) throw uploadError;
  const { data, error: signError } = await supabase.storage.from("avatars").createSignedUrl(path, 315360000);
  if (signError || !data) throw signError ?? new Error("Não foi possível gerar o link da foto.");
  const { error: profileError } = await supabase.from("profiles").update({ avatar_url: data.signedUrl }).eq("id", userId);
  if (profileError) throw profileError;
  return data.signedUrl;
}
