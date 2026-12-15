import { useEffect, useState } from "react";

/**
 * A `blob:` URL for bytes held in the page, revoked when they change or
 * the component unmounts. The CSP allows `blob:` images only (`img-src
 * 'self' blob: data:`, MASTERPLAN 4.1), so decrypted receipts never touch
 * the disk to be shown.
 */
export function useObjectUrl(
  bytes: Uint8Array<ArrayBuffer> | undefined,
  type: string
): string | undefined {
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    if (bytes === undefined) {
      setUrl(undefined);
      return undefined;
    }
    const created = URL.createObjectURL(new Blob([bytes], { type }));
    setUrl(created);
    return () => {
      URL.revokeObjectURL(created);
    };
  }, [bytes, type]);
  return url;
}
