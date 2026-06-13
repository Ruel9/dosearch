import JSZip from "jszip";

/**
 * hwpx 파일(ZIP+XML)에서 본문 텍스트를 추출합니다.
 * Contents/section0.xml, section1.xml ... 의 XML 태그를 제거하고 텍스트만 모읍니다.
 */
export async function extractHwpxText(
  buffer: ArrayBuffer,
  maxChars = 4000
): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const sectionNames = Object.keys(zip.files)
    .filter((name) => /^Contents\/section\d+\.xml$/i.test(name))
    .sort();

  let text = "";
  for (const name of sectionNames) {
    if (text.length >= maxChars) break;
    const xml = await zip.files[name].async("text");
    // <hp:t> 요소 안의 텍스트만 추출 (본문 텍스트 노드)
    const matches = xml.matchAll(/<hp:t[^>]*>([^<]*)<\/hp:t>/g);
    for (const m of matches) {
      text += m[1] + " ";
      if (text.length >= maxChars) break;
    }
  }
  return text.replace(/\s+/g, " ").trim().slice(0, maxChars);
}
