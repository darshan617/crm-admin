import { useEffect, useState } from "react";
import Cookies from "js-cookie";

const getToken = () => {
  let token = Cookies.get("token");
  if (!token) return "";

  try {
    const parsedToken = JSON.parse(token);
    if (typeof parsedToken === "string") token = parsedToken;
  } catch {
    // The cookie already contains a plain token.
  }

  return token;
};

export default function useAuthenticatedImage(urls) {
  const urlsKey = JSON.stringify(urls.filter(Boolean));
  const [loadedImage, setLoadedImage] = useState({
    key: "",
    src: "",
    error: null,
  });

  useEffect(() => {
    if (!urlsKey) return undefined;

    let active = true;
    let objectUrl = "";

    const loadImage = async () => {
      const failures = [];
      const token = getToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      for (const url of JSON.parse(urlsKey)) {
        try {
          const response = await fetch(url, {
            headers,
            cache: "no-store",
          });

          if (!response.ok) {
            failures.push(
              new Error(`Logo request failed (${response.status})`),
            );
            continue;
          }

          const blob = await response.blob();
          if (blob.type.includes("json") || blob.type.startsWith("text/")) {
            failures.push(new Error("Logo URL returned non-image content"));
            continue;
          }

          objectUrl = URL.createObjectURL(blob);
          if (!active) {
            URL.revokeObjectURL(objectUrl);
            return;
          }

          setLoadedImage({ key: urlsKey, src: objectUrl, error: null });
          return;
        } catch (error) {
          failures.push(error);
        }
      }

      if (active) {
        setLoadedImage({
          key: urlsKey,
          src: "",
          error: failures[0] || new Error("Unable to load company logo"),
        });
      }
    };

    loadImage();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [urlsKey]);

  if (loadedImage.key !== urlsKey) {
    return { src: "", error: null };
  }

  return { src: loadedImage.src, error: loadedImage.error };
}
