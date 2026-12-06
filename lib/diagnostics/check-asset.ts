export type AssetCheckResult = {
  ok: boolean;
  status: number;
  contentType: string;
  isHtml: boolean;
  message: string;
};

export async function inspectAsset(
  url: string,
  fetchImpl: typeof fetch = fetch
): Promise<AssetCheckResult> {
  const response = await fetchImpl(url, {
    method: 'GET',
    cache: 'no-store',
  });

  const contentType = response.headers.get('content-type') ?? '';
  const bodyPreview = (await response.text()).slice(0, 120).trimStart();
  const isHtml =
    contentType.toLowerCase().includes('text/html') ||
    bodyPreview.startsWith('<!DOCTYPE') ||
    bodyPreview.startsWith('<!doctype') ||
    bodyPreview.startsWith('<html') ||
    bodyPreview.startsWith('<');

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      contentType,
      isHtml,
      message: `Asset request failed with HTTP ${response.status}.`,
    };
  }

  if (isHtml) {
    return {
      ok: false,
      status: response.status,
      contentType,
      isHtml: true,
      message: 'Asset URL returned HTML instead of JavaScript.',
    };
  }

  return {
    ok: true,
    status: response.status,
    contentType,
    isHtml: false,
    message: 'Asset delivered cleanly.',
  };
}
