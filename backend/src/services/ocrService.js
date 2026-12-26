export async function runOcrFallback(buffer, mimeType = 'image/png') {
  if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { text: '', engine: 'ocr', warnings: ['empty_image_buffer'] };
  }

  let tesseract;
  try {
    const mod = await import('tesseract.js');
    tesseract = mod.default || mod;
  } catch {
    return {
      text: '',
      engine: 'ocr',
      warnings: ['tesseract.js is not installed; OCR fallback unavailable.'],
    };
  }

  for (const lang of ['eng+nep', 'eng']) {
    try {
      const { data } = await tesseract.recognize(buffer, lang, { logger: () => {} });
      return {
        text: (data?.text || '').trim(),
        engine: 'ocr',
        languageUsed: lang,
        warnings: [],
      };
    } catch {
      // try next language
    }
  }

  return {
    text: '',
    engine: 'ocr',
    warnings: ['OCR recognition failed for uploaded screenshot.'],
  };
}
